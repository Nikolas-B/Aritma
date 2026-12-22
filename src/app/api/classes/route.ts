import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireAuth, requireTeacher } from "@/lib/auth";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const classes = await prisma.classGroup.findMany({
    where:
      user.role === "TEACHER"
        ? {}
        : { archived: false, id: { in: user.enrolledClassIds } },
    include: {
      enrollments: {
        include: {
          student: {
            select: { id: true, name: true, email: true, avatarColor: true, status: true },
          },
        },
      },
      _count: {
        select: { enrollments: true, assignments: true, events: true, resources: true },
      },
    },
    orderBy: [{ archived: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ classes });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const code = String(body.code || `MATH-${Math.floor(100 + Math.random() * 900)}`)
    .trim()
    .toUpperCase();

  if (name.length < 2) {
    return NextResponse.json({ error: "Class name is required." }, { status: 400 });
  }

  const created = await prisma.classGroup.create({
    data: {
      name,
      code,
      subject: String(body.subject || "Mathematics"),
      educationalLevel: String(body.educationalLevel || ""),
      description: String(body.description || ""),
      color: String(body.color || "#3B4CCA"),
    },
  });

  // Automatically create a moderated class discussion channel
  const studentIds: string[] = Array.isArray(body.studentIds) ? body.studentIds.map(String) : [];
  for (const sid of studentIds) {
    await prisma.classEnrollment
      .create({ data: { classId: created.id, studentId: sid } })
      .catch(() => {});
  }

  await prisma.conversation.create({
    data: {
      type: "CLASS_CHANNEL",
      title: `${created.name} — Discussion`,
      classId: created.id,
      participants: {
        create: [
          { userId: user.id },
          ...studentIds.map((sid) => ({ userId: sid })),
        ],
      },
    },
  });

  await recordAuditLog({
    actorId: user.id,
    action: "CLASS_CREATED",
    entityType: "CLASS",
    entityId: created.id,
    details: { name: created.name, code: created.code },
  });

  return NextResponse.json({ classGroup: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  const existing = await prisma.classGroup.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Class not found." }, { status: 404 });

  const updated = await prisma.classGroup.update({
    where: { id },
    data: {
      name: typeof body.name === "string" ? body.name : existing.name,
      subject: typeof body.subject === "string" ? body.subject : existing.subject,
      educationalLevel:
        typeof body.educationalLevel === "string"
          ? body.educationalLevel
          : existing.educationalLevel,
      description: typeof body.description === "string" ? body.description : existing.description,
      color: typeof body.color === "string" ? body.color : existing.color,
      archived: typeof body.archived === "boolean" ? body.archived : existing.archived,
    },
  });

  if (Array.isArray(body.studentIds)) {
    const newIds: string[] = body.studentIds.map(String);
    await prisma.classEnrollment.deleteMany({
      where: { classId: id, studentId: { notIn: newIds } },
    });
    const channel = await prisma.conversation.findFirst({
      where: { type: "CLASS_CHANNEL", classId: id },
    });
    for (const sid of newIds) {
      await prisma.classEnrollment
        .upsert({
          where: { classId_studentId: { classId: id, studentId: sid } },
          update: {},
          create: { classId: id, studentId: sid },
        })
        .catch(() => {});
      if (channel) {
        await prisma.conversationParticipant
          .upsert({
            where: { conversationId_userId: { conversationId: channel.id, userId: sid } },
            update: {},
            create: { conversationId: channel.id, userId: sid },
          })
          .catch(() => {});
      }
    }
  }

  await recordAuditLog({
    actorId: user.id,
    action: "CLASS_UPDATED",
    entityType: "CLASS",
    entityId: id,
    details: { archived: updated.archived },
  });

  return NextResponse.json({ classGroup: updated });
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const id = req.nextUrl.searchParams.get("id") || "";
  const permanent = req.nextUrl.searchParams.get("permanent") === "1";
  if (permanent) {
    await prisma.classGroup.delete({ where: { id } }).catch(() => null);
  } else {
    await prisma.classGroup.update({ where: { id }, data: { archived: true } }).catch(() => null);
  }
  await recordAuditLog({
    actorId: user.id,
    action: permanent ? "CLASS_DELETED" : "CLASS_ARCHIVED",
    entityType: "CLASS",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
