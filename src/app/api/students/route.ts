import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, recordAuditLog, requireTeacher } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { error } = await requireTeacher();
  if (error) return error;

  const statusFilter = req.nextUrl.searchParams.get("status");

  const [students, invitations, classes] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: "STUDENT",
        ...(statusFilter && statusFilter !== "ALL" ? { status: statusFilter } : {}),
      },
      include: {
        enrollments: {
          include: { classGroup: { select: { id: true, name: true, code: true, color: true } } },
        },
        _count: {
          select: { submissions: true, attendanceRecords: true, quizAttempts: true },
        },
      },
      orderBy: [{ status: "asc" }, { name: "asc" }],
    }),
    prisma.invitation.findMany({
      where: { usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.classGroup.findMany({
      where: { archived: false },
      select: { id: true, name: true, code: true, color: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ students, invitations, classes });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const studentName = String(body.studentName || "").trim();
  const educationalLevel = String(body.educationalLevel || "").trim();
  const classIds = Array.isArray(body.classIds) ? body.classIds.map(String) : [];

  if (!email.includes("@") || studentName.length < 2) {
    return NextResponse.json({ error: "Valid student name and email are required." }, { status: 400 });
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return NextResponse.json({ error: "A user with this email already exists." }, { status: 409 });
  }

  const token = generateOpaqueToken(24);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 days

  const invitation = await prisma.invitation.create({
    data: {
      token,
      email,
      studentName,
      educationalLevel,
      classIdsJson: JSON.stringify(classIds),
      expiresAt,
      createdById: user.id,
    },
  });

  await recordAuditLog({
    actorId: user.id,
    action: "INVITATION_CREATED",
    entityType: "INVITATION",
    entityId: invitation.id,
    details: { email, studentName },
  });

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  return NextResponse.json(
    {
      invitation,
      inviteUrl: `${appUrl}/register?token=${token}`,
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const studentId = String(body.id || "");
  const existing = await prisma.user.findUnique({ where: { id: studentId } });
  if (!existing || existing.role !== "STUDENT") {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id: studentId },
    data: {
      name: typeof body.name === "string" ? body.name : existing.name,
      status: ["ACTIVE", "INACTIVE", "ARCHIVED"].includes(body.status)
        ? body.status
        : existing.status,
      educationalLevel:
        typeof body.educationalLevel === "string"
          ? body.educationalLevel
          : existing.educationalLevel,
      subjects: typeof body.subjects === "string" ? body.subjects : existing.subjects,
      guardianEmail:
        typeof body.guardianEmail === "string" ? body.guardianEmail : existing.guardianEmail,
      privateNotes:
        typeof body.privateNotes === "string" ? body.privateNotes : existing.privateNotes,
      permissions:
        typeof body.permissions === "string"
          ? body.permissions
          : body.permissions
            ? JSON.stringify(body.permissions)
            : existing.permissions,
    },
  });

  // Update class enrollments if provided
  if (Array.isArray(body.classIds)) {
    const newIds: string[] = body.classIds.map(String);
    await prisma.classEnrollment.deleteMany({
      where: { studentId, classId: { notIn: newIds } },
    });
    for (const cid of newIds) {
      await prisma.classEnrollment
        .upsert({
          where: { classId_studentId: { classId: cid, studentId } },
          update: {},
          create: { classId: cid, studentId },
        })
        .catch(() => {});
      const channel = await prisma.conversation.findFirst({
        where: { type: "CLASS_CHANNEL", classId: cid },
      });
      if (channel) {
        await prisma.conversationParticipant
          .upsert({
            where: { conversationId_userId: { conversationId: channel.id, userId: studentId } },
            update: {},
            create: { conversationId: channel.id, userId: studentId },
          })
          .catch(() => {});
      }
    }
  }

  if (updated.status !== "ACTIVE") {
    await prisma.session.deleteMany({ where: { userId: studentId } });
  }

  await recordAuditLog({
    actorId: user.id,
    action: "STUDENT_UPDATED",
    entityType: "USER",
    entityId: studentId,
    details: { status: updated.status },
  });

  return NextResponse.json({ student: updated });
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const inviteId = req.nextUrl.searchParams.get("inviteId");
  if (inviteId) {
    await prisma.invitation.delete({ where: { id: inviteId } }).catch(() => null);
    return NextResponse.json({ ok: true });
  }

  const studentId = req.nextUrl.searchParams.get("id");
  if (!studentId) return NextResponse.json({ error: "ID required." }, { status: 400 });

  // Archive by default unless explicit permanent=1 is passed
  const permanent = req.nextUrl.searchParams.get("permanent") === "1";
  if (permanent) {
    await prisma.user.delete({ where: { id: studentId } }).catch(() => null);
    await recordAuditLog({
      actorId: user.id,
      action: "STUDENT_DELETED_PERMANENTLY",
      entityType: "USER",
      entityId: studentId,
    });
  } else {
    await prisma.user.update({
      where: { id: studentId },
      data: { status: "ARCHIVED" },
    });
    await prisma.session.deleteMany({ where: { userId: studentId } });
    await recordAuditLog({
      actorId: user.id,
      action: "STUDENT_ARCHIVED",
      entityType: "USER",
      entityId: studentId,
    });
  }
  return NextResponse.json({ ok: true });
}
