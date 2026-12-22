import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser, recordAuditLog } from "@/lib/auth";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await recordAuditLog({
      actorId: user.id,
      action: "LOGOUT",
      entityType: "AUTH",
      entityId: user.id,
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
