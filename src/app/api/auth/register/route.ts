import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createSession,
  hashPassword,
  recordAuditLog,
  setSessionCookie,
} from "@/lib/auth";

const registerSchema = z.object({
  token: z.string().min(8),
  name: z.string().min(2).max(120),
  password: z.string().min(8, "Password must be at least 8 characters."),
  locale: z.enum(["en", "el"]).optional(),
});

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Invitation token required." }, { status: 400 });
  }
  const invite = await prisma.invitation.findUnique({ where: { token } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return NextResponse.json({ error: "Invitation link is invalid or expired." }, { status: 404 });
  }
  return NextResponse.json({
    email: invite.email,
    studentName: invite.studentName,
    educationalLevel: invite.educationalLevel,
    expiresAt: invite.expiresAt,
  });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const limit = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many attempts. Please wait." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid registration fields." },
      { status: 400 }
    );
  }

  const invite = await prisma.invitation.findUnique({
    where: { token: parsed.data.token },
  });

  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return NextResponse.json(
      { error: "This invitation link is invalid, expired, or has already been used." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email: invite.email.toLowerCase() },
  });
  if (existing) {
    return NextResponse.json({ error: "An account already exists for this email." }, { status: 409 });
  }

  const palette = ["#2F7D6D", "#3B4CCA", "#8C4A6E", "#B46A2C", "#3D6A8A"];
  const color = palette[Math.floor(Math.random() * palette.length)];

  const student = await prisma.user.create({
    data: {
      email: invite.email.toLowerCase(),
      name: parsed.data.name.trim(),
      passwordHash: hashPassword(parsed.data.password),
      role: "STUDENT",
      status: "ACTIVE",
      avatarColor: color,
      educationalLevel: invite.educationalLevel,
      locale: parsed.data.locale ?? "en",
      permissions: JSON.stringify({
        canMessageClass: true,
        canRequestReschedule: true,
        canUseCollabWhiteboard: true,
      }),
    },
  });

  let classIds: string[] = [];
  try {
    classIds = JSON.parse(invite.classIdsJson);
  } catch {
    classIds = [];
  }

  for (const classId of classIds) {
    await prisma.classEnrollment
      .create({ data: { classId, studentId: student.id } })
      .catch(() => {});
    const channel = await prisma.conversation.findFirst({
      where: { type: "CLASS_CHANNEL", classId },
    });
    if (channel) {
      await prisma.conversationParticipant
        .create({ data: { conversationId: channel.id, userId: student.id } })
        .catch(() => {});
    }
  }

  // Create direct conversation with teacher
  await prisma.conversation.create({
    data: {
      type: "DIRECT",
      title: `Teacher & ${student.name}`,
      participants: {
        create: [{ userId: invite.createdById }, { userId: student.id }],
      },
    },
  });

  await prisma.invitation.update({
    where: { id: invite.id },
    data: { usedAt: new Date() },
  });

  const { token, expiresAt } = await createSession(
    student.id,
    ip,
    req.headers.get("user-agent") || ""
  );
  await setSessionCookie(token, expiresAt);

  await recordAuditLog({
    actorId: student.id,
    action: "STUDENT_REGISTERED_VIA_INVITE",
    entityType: "USER",
    entityId: student.id,
    details: { email: student.email, inviteId: invite.id },
    ipAddress: ip,
  });

  return NextResponse.json({
    user: { id: student.id, email: student.email, name: student.name, role: student.role },
  });
}
