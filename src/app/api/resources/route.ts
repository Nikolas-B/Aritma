import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTeacher } from "@/lib/auth";
import {
  createNotifications,
  getAllActiveStudentIds,
  getClassStudentIds,
} from "@/lib/notifications";

const createResourceSchema = z.object({
  title: z.string().min(2).max(180),
  description: z.string().optional(),
  resourceType: z.enum([
    "PDF",
    "WORKSHEET",
    "FORMULA_SHEET",
    "PRESENTATION",
    "IMAGE",
    "VIDEO_LINK",
    "PAST_PAPER",
    "WORKED_SOLUTION",
    "REVISION",
  ]),
  folder: z.string().optional(),
  educationalLevel: z.string().optional(),
  topic: z.string().optional(),
  chapter: z.string().optional(),
  tags: z.string().optional(),
  externalUrl: z.string().optional(),
  fileId: z.string().nullable().optional(),
  classId: z.string().nullable().optional(),
  studentId: z.string().nullable().optional(),
  isPublicToAllStudents: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isTeacher = user.role === "TEACHER";
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const type = req.nextUrl.searchParams.get("type");
  const topic = req.nextUrl.searchParams.get("topic");
  const folder = req.nextUrl.searchParams.get("folder");

  const resources = await prisma.resource.findMany({
    where: {
      ...(isTeacher
        ? {}
        : {
            OR: [
              { isPublicToAllStudents: true },
              { studentId: user.id },
              { classId: { in: user.enrolledClassIds } },
            ],
          }),
      ...(type && type !== "ALL" ? { resourceType: type } : {}),
      ...(topic && topic !== "ALL" ? { topic } : {}),
      ...(folder && folder !== "ALL" ? { folder: { startsWith: folder } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { topic: { contains: q } },
              { chapter: { contains: q } },
              { tags: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      file: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true } },
      classGroup: { select: { id: true, name: true, color: true } },
      student: { select: { id: true, name: true } },
      favorites: { where: { userId: user.id } },
      recents: { where: { userId: user.id } },
    },
    orderBy: { createdAt: "desc" },
  });

  const enriched = resources.map((r) => ({
    ...r,
    isFavorite: r.favorites.length > 0,
    lastAccessedAt: r.recents[0]?.accessedAt ?? null,
  }));

  return NextResponse.json({ resources: enriched });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => null);
  const parsed = createResourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid resource metadata." }, { status: 400 });
  }

  const d = parsed.data;
  const created = await prisma.resource.create({
    data: {
      title: d.title,
      description: d.description ?? "",
      resourceType: d.resourceType,
      folder: d.folder || "General",
      educationalLevel: d.educationalLevel ?? "",
      topic: d.topic ?? "",
      chapter: d.chapter ?? "",
      tags: d.tags ?? "",
      externalUrl: d.externalUrl ?? "",
      fileId: d.fileId || null,
      classId: d.classId || null,
      studentId: d.studentId || null,
      isPublicToAllStudents: d.isPublicToAllStudents ?? false,
      uploadedById: user.id,
    },
  });

  if (d.fileId) {
    await prisma.storedFile.updateMany({
      where: { id: d.fileId, uploaderId: user.id },
      data: { scopeType: "RESOURCE", scopeId: created.id },
    });
  }

  let recipientIds: string[] = [];
  if (created.isPublicToAllStudents) recipientIds = await getAllActiveStudentIds();
  else if (created.classId) recipientIds = await getClassStudentIds(created.classId);
  else if (created.studentId) recipientIds = [created.studentId];

  if (recipientIds.length > 0) {
    await createNotifications({
      userIds: recipientIds,
      category: "RESOURCE",
      title: `New material: ${created.title}`,
      body: `${created.resourceType.replace("_", " ")} · ${created.topic || created.folder}`,
      linkUrl: "/resources",
      groupKey: "resources",
    });
  }

  return NextResponse.json({ resource: created }, { status: 201 });
}
