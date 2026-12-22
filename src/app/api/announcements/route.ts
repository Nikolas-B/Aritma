import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTeacher } from "@/lib/auth";
import {
  createNotifications,
  getAllActiveStudentIds,
  getClassStudentIds,
} from "@/lib/notifications";
import { emitRealtime } from "@/lib/realtime";

const createAnnSchema = z.object({
  title: z.string().min(2).max(180),
  content: z.string().min(2),
  targetType: z.enum(["ALL", "CLASS", "STUDENT"]),
  targetClassId: z.string().nullable().optional(),
  targetStudentId: z.string().nullable().optional(),
  pinned: z.boolean().optional(),
  allowComments: z.boolean().optional(),
  publishAt: z.string().optional(),
  links: z.array(z.object({ label: z.string(), url: z.string() })).optional(),
});

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isTeacher = user.role === "TEACHER";
  const now = new Date();

  const announcements = await prisma.announcement.findMany({
    where: isTeacher
      ? {}
      : {
          archived: false,
          publishAt: { lte: now },
          OR: [
            { targetType: "ALL" },
            { targetStudentId: user.id },
            { targetClassId: { in: user.enrolledClassIds } },
          ],
        },
    include: {
      author: { select: { id: true, name: true, avatarColor: true } },
      targetClass: { select: { id: true, name: true, color: true } },
      targetStudent: { select: { id: true, name: true } },
      reads: {
        include: { user: { select: { id: true, name: true } } },
      },
      comments: {
        include: { author: { select: { id: true, name: true, role: true, avatarColor: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: [{ pinned: "desc" }, { publishAt: "desc" }],
  });

  // Load files attached to announcements
  const annIds = announcements.map((a) => a.id);
  const files = await prisma.storedFile.findMany({
    where: { scopeType: "ANNOUNCEMENT", scopeId: { in: annIds } },
  });

  const enriched = announcements.map((a) => ({
    ...a,
    files: files.filter((f) => f.scopeId === a.id),
    reads: isTeacher ? a.reads : a.reads.filter((r) => r.userId === user.id),
  }));

  return NextResponse.json({ announcements: enriched });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => null);
  const parsed = createAnnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid announcement payload." }, { status: 400 });
  }

  const d = parsed.data;
  const created = await prisma.announcement.create({
    data: {
      title: d.title,
      content: d.content,
      targetType: d.targetType,
      targetClassId: d.targetType === "CLASS" ? d.targetClassId || null : null,
      targetStudentId: d.targetType === "STUDENT" ? d.targetStudentId || null : null,
      pinned: d.pinned ?? false,
      allowComments: d.allowComments ?? true,
      publishAt: d.publishAt ? new Date(d.publishAt) : new Date(),
      linksJson: JSON.stringify(d.links ?? []),
      authorId: user.id,
    },
  });

  // Attach any pre-uploaded file IDs
  if (Array.isArray(body?.fileIds) && body.fileIds.length > 0) {
    await prisma.storedFile.updateMany({
      where: { id: { in: body.fileIds }, uploaderId: user.id },
      data: { scopeType: "ANNOUNCEMENT", scopeId: created.id },
    });
  }

  let recipientIds: string[] = [];
  if (d.targetType === "ALL") recipientIds = await getAllActiveStudentIds();
  else if (d.targetType === "CLASS" && d.targetClassId)
    recipientIds = await getClassStudentIds(d.targetClassId);
  else if (d.targetType === "STUDENT" && d.targetStudentId)
    recipientIds = [d.targetStudentId];

  if (recipientIds.length > 0) {
    await createNotifications({
      userIds: recipientIds,
      category: "ANNOUNCEMENT",
      title: created.title,
      body: created.content.slice(0, 140),
      linkUrl: "/announcements",
      groupKey: "announcements",
    });
    emitRealtime("announcement:new", { announcementId: created.id }, recipientIds);
  }

  return NextResponse.json({ announcement: created }, { status: 201 });
}
