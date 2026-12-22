import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  recordAuditLog,
} from "@/lib/auth";

const requestResetSchema = z.object({
  action: z.literal("request"),
  email: z.string().email(),
});

const confirmResetSchema = z.object({
  action: z.literal("confirm"),
  token: z.string().min(10),
  newPassword: z.string().min(8),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const limit = checkRateLimit(`pwreset:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests. Please wait." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (body?.action === "request") {
    const parsed = requestResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required." }, { status: 400 });
    }
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.trim().toLowerCase() },
    });
    if (user && user.status === "ACTIVE") {
      const rawToken = generateOpaqueToken(24);
      await prisma.passwordResetToken.create({
        data: {
          tokenHash: hashToken(rawToken),
          userId: user.id,
          expiresAt: new Date(Date.now() + 1000 * 60 * 30), // 30 mins
        },
      });
      await recordAuditLog({
        actorId: user.id,
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "AUTH",
        entityId: user.id,
        ipAddress: ip,
      });
      // In local development without SMTP configured, return preview token cleanly
      return NextResponse.json({
        message: "If an account exists for that email, a password recovery token has been issued.",
        devResetToken: process.env.NODE_ENV !== "production" ? rawToken : undefined,
      });
    }
    return NextResponse.json({
      message: "If an account exists for that email, a password recovery token has been issued.",
    });
  }

  if (body?.action === "confirm") {
    const parsed = confirmResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid reset token and password (8+ chars) required." },
        { status: 400 }
      );
    }
    const tokenHash = hashToken(parsed.data.token);
    const reset = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      return NextResponse.json({ error: "Reset token is invalid or expired." }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: reset.userId },
      data: { passwordHash: hashPassword(parsed.data.newPassword) },
    });
    await prisma.passwordResetToken.update({
      where: { id: reset.id },
      data: { usedAt: new Date() },
    });
    await prisma.session.deleteMany({ where: { userId: reset.userId } });
    await recordAuditLog({
      actorId: reset.userId,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "AUTH",
      entityId: reset.userId,
      ipAddress: ip,
    });
    return NextResponse.json({ message: "Password updated successfully. You may now sign in." });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
