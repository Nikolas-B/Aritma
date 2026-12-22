import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const pages = await prisma.notebookPage.findMany({
    where:
      user.role === "TEACHER"
        ? { OR: [{ ownerId: user.id }, { isShared: true }] }
        : {
            OR: [
              { ownerId: user.id },
              { isShared: true, classId: { in: user.enrolledClassIds } },
            ],
          },
    include: {
      owner: { select: { id: true, name: true, role: true } },
      classGroup: { select: { id: true, name: true } },
      event: { select: { id: true, title: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ pages });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const title = String(body.title || "Untitled Note").trim();
  const section = String(body.section || "General").trim();
  const content = String(body.content || "");
  const isShared = user.role === "TEACHER" && Boolean(body.isShared);

  const page = await prisma.notebookPage.create({
    data: {
      ownerId: user.id,
      classId: isShared ? body.classId || null : null,
      eventId: body.eventId || null,
      section,
      title,
      content,
      isShared,
    },
  });

  return NextResponse.json({ page }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  const existing = await prisma.notebookPage.findUnique({ where: { id } });
  if (!existing || existing.ownerId !== user.id) {
    return NextResponse.json({ error: "Not found or forbidden." }, { status: 403 });
  }

  const updated = await prisma.notebookPage.update({
    where: { id },
    data: {
      title: typeof body.title === "string" ? body.title : existing.title,
      section: typeof body.section === "string" ? body.section : existing.section,
      content: typeof body.content === "string" ? body.content : existing.content,
      isShared:
        user.role === "TEACHER" && typeof body.isShared === "boolean"
          ? body.isShared
          : existing.isShared,
      classId:
        user.role === "TEACHER" && body.classId !== undefined ? body.classId || null : existing.classId,
    },
  });

  return NextResponse.json({ page: updated });
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const id = req.nextUrl.searchParams.get("id") || "";
  const existing = await prisma.notebookPage.findUnique({ where: { id } });
  if (!existing || existing.ownerId !== user.id) {
    return NextResponse.json({ error: "Not found or forbidden." }, { status: 403 });
  }

  await prisma.notebookPage.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
