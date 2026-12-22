import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTeacher } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  const ann = await prisma.announcement.findUnique({ where: { id } });
  if (!ann) return NextResponse.json({ error: "Announcement not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));

  // Student or teacher: mark read / acknowledge
  if (body.action === "acknowledge" || body.action === "read") {
    await prisma.announcementRead.upsert({
      where: { announcementId_userId: { announcementId: id, userId: user.id } },
      update: {
        acknowledged: body.action === "acknowledge" ? true : undefined,
        readAt: new Date(),
      },
      create: {
        announcementId: id,
        userId: user.id,
        acknowledged: body.action === "acknowledge",
      },
    });
    return NextResponse.json({ ok: true });
  }

  // Add comment
  if (body.action === "comment") {
    if (!ann.allowComments && user.role !== "TEACHER") {
      return NextResponse.json({ error: "Comments are disabled on this announcement." }, { status: 403 });
    }
    const content = String(body.content || "").trim();
    if (!content) return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });

    const comment = await prisma.announcementComment.create({
      data: { announcementId: id, authorId: user.id, content },
      include: { author: { select: { id: true, name: true, role: true, avatarColor: true } } },
    });
    return NextResponse.json({ comment }, { status: 201 });
  }

  // Teacher edits
  if (user.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const updated = await prisma.announcement.update({
    where: { id },
    data: {
      title: typeof body.title === "string" ? body.title : ann.title,
      content: typeof body.content === "string" ? body.content : ann.content,
      pinned: typeof body.pinned === "boolean" ? body.pinned : ann.pinned,
      archived: typeof body.archived === "boolean" ? body.archived : ann.archived,
      allowComments:
        typeof body.allowComments === "boolean" ? body.allowComments : ann.allowComments,
    },
  });

  return NextResponse.json({ announcement: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireTeacher();
  if (error) return error;

  const { id } = await context.params;
  await prisma.announcement.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
