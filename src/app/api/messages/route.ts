import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { createNotifications } from "@/lib/notifications";
import { emitRealtime } from "@/lib/realtime";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const search = req.nextUrl.searchParams.get("q")?.trim();

  const conversations = await prisma.conversation.findMany({
    where: {
      participants: { some: { userId: user.id } },
    },
    include: {
      classGroup: { select: { id: true, name: true, color: true } },
      participants: {
        include: {
          user: { select: { id: true, name: true, role: true, avatarColor: true, status: true } },
        },
      },
      messages: {
        where: search ? { content: { contains: search } } : undefined,
        include: {
          sender: { select: { id: true, name: true, role: true, avatarColor: true } },
          file: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const enriched = conversations.map((c) => {
    const me = c.participants.find((p) => p.userId === user.id);
    const lastRead = me?.lastReadAt ?? new Date(0);
    const unreadCount = c.messages.filter(
      (m) => m.senderId !== user.id && new Date(m.createdAt) > new Date(lastRead)
    ).length;

    const other = c.participants.find((p) => p.userId !== user.id)?.user;
    const displayTitle =
      c.type === "DIRECT" && other ? other.name : c.title || c.classGroup?.name || "Channel";

    return {
      ...c,
      displayTitle,
      unreadCount,
    };
  });

  // Also return available direct-message recipients (for teacher: all active students; for student: teacher only!)
  const recipients =
    user.role === "TEACHER"
      ? await prisma.user.findMany({
          where: { role: "STUDENT", status: "ACTIVE" },
          select: { id: true, name: true, avatarColor: true, educationalLevel: true },
          orderBy: { name: "asc" },
        })
      : await prisma.user.findMany({
          where: { role: "TEACHER", status: "ACTIVE" },
          select: { id: true, name: true, avatarColor: true, educationalLevel: true },
        });

  return NextResponse.json({ conversations: enriched, recipients });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));

  // Mark conversation as read
  if (body.action === "mark_read") {
    const conversationId = String(body.conversationId || "");
    await prisma.conversationParticipant.updateMany({
      where: { conversationId, userId: user.id },
      data: { lastReadAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  }

  // Start or find a direct conversation (student-to-student private messaging strictly disabled!)
  if (body.action === "start_direct") {
    const targetUserId = String(body.targetUserId || "");
    const target = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!target || target.status !== "ACTIVE") {
      return NextResponse.json({ error: "Recipient not found." }, { status: 404 });
    }

    if (user.role === "STUDENT" && target.role === "STUDENT") {
      return NextResponse.json(
        { error: "Private student-to-student messaging is disabled by workspace policy." },
        { status: 403 }
      );
    }

    const existing = await prisma.conversation.findFirst({
      where: {
        type: "DIRECT",
        AND: [
          { participants: { some: { userId: user.id } } },
          { participants: { some: { userId: target.id } } },
        ],
      },
    });

    if (existing) {
      return NextResponse.json({ conversation: existing });
    }

    const created = await prisma.conversation.create({
      data: {
        type: "DIRECT",
        title: `${user.name} & ${target.name}`,
        participants: {
          create: [{ userId: user.id }, { userId: target.id }],
        },
      },
    });
    return NextResponse.json({ conversation: created }, { status: 201 });
  }

  // Send message in an existing conversation
  const conversationId = String(body.conversationId || "");
  const content = String(body.content || "").trim();
  const fileId = body.fileId ? String(body.fileId) : null;

  if (!conversationId || (!content && !fileId)) {
    return NextResponse.json({ error: "Conversation and message content required." }, { status: 400 });
  }

  const membership = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Forbidden: not a participant in this conversation." }, { status: 403 });
  }

  // Check student class channel permission
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { participants: true },
  });
  if (!conv) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  if (conv.type === "CLASS_CHANNEL" && user.role === "STUDENT") {
    try {
      const perms = JSON.parse(user.permissions || "{}");
      if (perms.canMessageClass === false) {
        return NextResponse.json(
          { error: "Class channel posting is disabled for your account." },
          { status: 403 }
        );
      }
    } catch {
      // default allowed
    }
  }

  const hasMath = /\$[^$]+\$/.test(content) || Boolean(body.hasMath);

  if (fileId) {
    await prisma.storedFile.updateMany({
      where: { id: fileId, uploaderId: user.id },
      data: { scopeType: "MESSAGE", scopeId: conversationId },
    });
  }

  const message = await prisma.message.create({
    data: {
      conversationId,
      senderId: user.id,
      content,
      hasMath,
      fileId,
    },
    include: {
      sender: { select: { id: true, name: true, role: true, avatarColor: true } },
      file: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true } },
    },
  });

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });

  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    data: { lastReadAt: new Date() },
  });

  const recipientIds = conv.participants
    .map((p) => p.userId)
    .filter((id) => id !== user.id);

  emitRealtime(
    "message:new",
    { conversationId, message },
    [...recipientIds, user.id]
  );

  await createNotifications({
    userIds: recipientIds,
    category: "MESSAGE",
    title: `Νέο μήνυμα από ${user.name}`,
    body: content ? content.slice(0, 120) : "Στάλθηκε συνημμένο αρχείο",
    linkUrl: "/messages",
    groupKey: `msg:${conversationId}`,
  });

  return NextResponse.json({ message }, { status: 201 });
}
