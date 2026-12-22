import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, recordAuditLog, requireAuth, verifyPassword } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  // Personal academic data JSON export (privacy & GDPR compliance)
  if (req.nextUrl.searchParams.get("export") === "json") {
    const full = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        educationalLevel: true,
        subjects: true,
        bio: true,
        locale: true,
        timezone: true,
        createdAt: true,
        enrollments: { include: { classGroup: { select: { name: true, code: true } } } },
        submissions: {
          select: {
            assignmentId: true,
            status: true,
            grade: true,
            feedback: true,
            submittedAt: true,
          },
        },
        attendanceRecords: {
          select: { status: true, notes: true, recordedAt: true },
        },
        notebooks: {
          select: { section: true, title: true, content: true, updatedAt: true },
        },
        learningGoals: true,
      },
    });
    await recordAuditLog({
      actorId: user.id,
      action: "PERSONAL_DATA_EXPORTED",
      entityType: "USER",
      entityId: user.id,
    });
    return new NextResponse(JSON.stringify(full, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="aritma-my-data.json"`,
      },
    });
  }

  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));

  // Change password flow
  if (body.action === "change_password") {
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    if (newPassword.length < 8) {
      return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });
    }
    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser || !verifyPassword(currentPassword, dbUser.passwordHash)) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(newPassword) },
    });
    await recordAuditLog({
      actorId: user.id,
      action: "PASSWORD_CHANGED",
      entityType: "USER",
      entityId: user.id,
    });
    return NextResponse.json({ ok: true });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      name: typeof body.name === "string" && body.name.trim().length >= 2 ? body.name.trim() : user.name,
      bio: typeof body.bio === "string" ? body.bio : user.bio,
      phone: typeof body.phone === "string" ? body.phone : user.phone,
      educationalLevel:
        typeof body.educationalLevel === "string" ? body.educationalLevel : user.educationalLevel,
      subjects: typeof body.subjects === "string" ? body.subjects : user.subjects,
      locale: body.locale === "el" ? "el" : body.locale === "en" ? "en" : user.locale,
      theme: body.theme === "dark" ? "dark" : body.theme === "light" ? "light" : user.theme,
      timezone: typeof body.timezone === "string" ? body.timezone : user.timezone,
      notificationPrefs:
        typeof body.notificationPrefs === "string"
          ? body.notificationPrefs
          : body.notificationPrefs
            ? JSON.stringify(body.notificationPrefs)
            : user.notificationPrefs,
    },
  });

  return NextResponse.json({
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      locale: updated.locale,
      theme: updated.theme,
      timezone: updated.timezone,
      bio: updated.bio,
      phone: updated.phone,
      educationalLevel: updated.educationalLevel,
      subjects: updated.subjects,
      notificationPrefs: updated.notificationPrefs,
    },
  });
}
