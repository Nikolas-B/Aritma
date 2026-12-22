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
  const res = await prisma.resource.findUnique({ where: { id } });
  if (!res) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));

  if (body.action === "favorite") {
    const existing = await prisma.resourceFavorite.findUnique({
      where: { userId_resourceId: { userId: user.id, resourceId: id } },
    });
    if (existing) {
      await prisma.resourceFavorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ isFavorite: false });
    } else {
      await prisma.resourceFavorite.create({ data: { userId: user.id, resourceId: id } });
      return NextResponse.json({ isFavorite: true });
    }
  }

  if (body.action === "access") {
    await prisma.resourceRecent.upsert({
      where: { userId_resourceId: { userId: user.id, resourceId: id } },
      update: { accessedAt: new Date() },
      create: { userId: user.id, resourceId: id },
    });
    return NextResponse.json({ ok: true });
  }

  if (user.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const updated = await prisma.resource.update({
    where: { id },
    data: {
      title: typeof body.title === "string" ? body.title : res.title,
      description: typeof body.description === "string" ? body.description : res.description,
      folder: typeof body.folder === "string" ? body.folder : res.folder,
      topic: typeof body.topic === "string" ? body.topic : res.topic,
      chapter: typeof body.chapter === "string" ? body.chapter : res.chapter,
      tags: typeof body.tags === "string" ? body.tags : res.tags,
    },
  });

  return NextResponse.json({ resource: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireTeacher();
  if (error) return error;

  const { id } = await context.params;
  await prisma.resource.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
