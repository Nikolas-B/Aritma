import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { emitRealtime } from "@/lib/realtime";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isTeacher = user.role === "TEACHER";

  const workspaces = await prisma.mathWorkspace.findMany({
    where: isTeacher
      ? { OR: [{ ownerId: user.id }, { isSharedWithTeacher: true }, { isSharedWithClass: true }] }
      : {
          OR: [
            { ownerId: user.id },
            { isSharedWithClass: true, classId: { in: user.enrolledClassIds } },
            { isSharedWithClass: true, classId: null },
          ],
        },
    include: {
      owner: { select: { id: true, name: true, role: true } },
      classGroup: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ workspaces });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const title = String(body.title || "Untitled Math Workspace").trim();
  const mode = ["GRAPH", "GEOMETRY", "WHITEBOARD"].includes(body.mode) ? body.mode : "GRAPH";
  const dataJson = typeof body.dataJson === "string" ? body.dataJson : JSON.stringify(body.data ?? {});

  const workspace = await prisma.mathWorkspace.create({
    data: {
      title,
      mode,
      dataJson,
      ownerId: user.id,
      classId: user.role === "TEACHER" ? body.classId || null : null,
      isSharedWithTeacher: Boolean(body.isSharedWithTeacher),
      isSharedWithClass: user.role === "TEACHER" ? Boolean(body.isSharedWithClass) : false,
      isCollaborative: user.role === "TEACHER" ? Boolean(body.isCollaborative) : false,
    },
  });

  return NextResponse.json({ workspace }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  const existing = await prisma.mathWorkspace.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Workspace not found." }, { status: 404 });

  const canEdit =
    existing.ownerId === user.id ||
    user.role === "TEACHER" ||
    (existing.isCollaborative &&
      (!existing.classId || user.enrolledClassIds.includes(existing.classId)));

  if (!canEdit) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const dataJson =
    typeof body.dataJson === "string"
      ? body.dataJson
      : body.data
        ? JSON.stringify(body.data)
        : existing.dataJson;

  const updated = await prisma.mathWorkspace.update({
    where: { id },
    data: {
      title: typeof body.title === "string" ? body.title : existing.title,
      dataJson,
      isSharedWithTeacher:
        typeof body.isSharedWithTeacher === "boolean"
          ? body.isSharedWithTeacher
          : existing.isSharedWithTeacher,
      isSharedWithClass:
        user.role === "TEACHER" && typeof body.isSharedWithClass === "boolean"
          ? body.isSharedWithClass
          : existing.isSharedWithClass,
      isCollaborative:
        user.role === "TEACHER" && typeof body.isCollaborative === "boolean"
          ? body.isCollaborative
          : existing.isCollaborative,
    },
  });

  if (updated.isCollaborative) {
    emitRealtime("whiteboard:sync", {
      workspaceId: updated.id,
      updatedBy: user.id,
      updatedByName: user.name,
      dataJson: updated.dataJson,
    });
  }

  return NextResponse.json({ workspace: updated });
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const id = req.nextUrl.searchParams.get("id") || "";
  const existing = await prisma.mathWorkspace.findUnique({ where: { id } });
  if (!existing || (existing.ownerId !== user.id && user.role !== "TEACHER")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  await prisma.mathWorkspace.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
