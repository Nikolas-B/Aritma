import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, AuthUser } from "@/lib/auth";
import { emitRealtime } from "@/lib/realtime";

interface RoomParticipant {
  userId: string;
  name: string;
  role: "TEACHER" | "STUDENT";
  avatarColor: string;
  joinedAt: number;
  lastSeen: number;
  handRaised: boolean;
}

interface RoomChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: "TEACHER" | "STUDENT";
  avatarColor: string;
  content: string;
  createdAt: string;
}

interface RoomState {
  participants: Map<string, RoomParticipant>;
  chat: RoomChatMsg[];
}

const globalForRooms = globalThis as unknown as {
  aritmaRooms: Map<string, RoomState> | undefined;
};

const rooms = globalForRooms.aritmaRooms ?? new Map<string, RoomState>();
if (process.env.NODE_ENV !== "production") {
  globalForRooms.aritmaRooms = rooms;
}

function getOrCreateRoom(roomId: string): RoomState {
  let state = rooms.get(roomId);
  if (!state) {
    state = { participants: new Map(), chat: [] };
    rooms.set(roomId, state);
  }
  // Prune stale participants (> 45s without heartbeat)
  const cutoff = Date.now() - 45_000;
  for (const [uid, p] of state.participants.entries()) {
    if (p.lastSeen < cutoff) state.participants.delete(uid);
  }
  return state;
}

async function canAccessRoom(user: AuthUser, roomId: string): Promise<boolean> {
  if (user.role === "TEACHER") return true;

  // Direct teacher-student 1-to-1 room: "dm-<studentId>"
  if (roomId.startsWith("dm-")) {
    return roomId === `dm-${user.id}`;
  }

  // Lesson-based room: CalendarEvent id
  const ev = await prisma.calendarEvent.findUnique({
    where: { id: roomId },
    select: { studentId: true, classId: true },
  });
  if (!ev) return false;
  return (
    ev.studentId === user.id ||
    (ev.classId !== null && user.enrolledClassIds.includes(ev.classId))
  );
}

function getIceServers() {
  const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  ];
  if (process.env.TURN_URL) {
    iceServers.push({
      urls: process.env.TURN_URL,
      username: process.env.TURN_USERNAME || undefined,
      credential: process.env.TURN_CREDENTIAL || undefined,
    });
  }
  return iceServers;
}

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const roomId = req.nextUrl.searchParams.get("roomId");

  // If no roomId provided, return list of available live rooms (scheduled lessons + 1-to-1 rooms)
  if (!roomId) {
    const isTeacher = user.role === "TEACHER";
    const [lessons, students] = await Promise.all([
      prisma.calendarEvent.findMany({
        where: {
          status: { not: "CANCELLED" },
          type: { in: ["INDIVIDUAL_LESSON", "GROUP_LESSON", "EXAM"] },
          ...(isTeacher
            ? {}
            : {
                OR: [{ studentId: user.id }, { classId: { in: user.enrolledClassIds } }],
              }),
        },
        include: {
          classGroup: { select: { id: true, name: true, color: true } },
          student: { select: { id: true, name: true } },
        },
        orderBy: { startTime: "asc" },
        take: 12,
      }),
      isTeacher
        ? prisma.user.findMany({
            where: { role: "STUDENT", status: "ACTIVE" },
            select: { id: true, name: true, educationalLevel: true, avatarColor: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
    ]);

    const roomList = [
      ...lessons.map((l) => {
        const st = rooms.get(l.id);
        return {
          id: l.id,
          kind: "LESSON" as const,
          title: l.title,
          subtitle: l.classGroup?.name || l.student?.name || "Μάθημα",
          startTime: l.startTime,
          meetingUrl: l.meetingUrl || "",
          activeCount: st ? st.participants.size : 0,
        };
      }),
      ...(isTeacher
        ? students.map((s) => {
            const rid = `dm-${s.id}`;
            const st = rooms.get(rid);
            return {
              id: rid,
              kind: "DIRECT" as const,
              title: `1-προς-1 με ${s.name}`,
              subtitle: s.educationalLevel || "Ιδιαίτερο δωμάτιο",
              startTime: null,
              meetingUrl: "",
              activeCount: st ? st.participants.size : 0,
            };
          })
        : [
            {
              id: `dm-${user.id}`,
              kind: "DIRECT" as const,
              title: "Ιδιαίτερο Δωμάτιο 1-προς-1 με Καθηγητή",
              subtitle: "Άμεση βιντεοκλήση",
              startTime: null,
              meetingUrl: "",
              activeCount: rooms.get(`dm-${user.id}`)?.participants.size || 0,
            },
          ]),
    ];

    return NextResponse.json({
      rooms: roomList,
      iceServers: getIceServers(),
    });
  }

  const allowed = await canAccessRoom(user, roomId);
  if (!allowed) {
    return NextResponse.json({ error: "Δεν έχεις πρόσβαση σε αυτή την αίθουσα." }, { status: 403 });
  }

  const state = getOrCreateRoom(roomId);
  return NextResponse.json({
    roomId,
    participants: Array.from(state.participants.values()),
    chat: state.chat.slice(-80),
    iceServers: getIceServers(),
  });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const roomId = String(body.roomId || "");
  const action = String(body.action || "");

  if (!roomId) {
    return NextResponse.json({ error: "Απαιτείται κωδικός αίθουσας." }, { status: 400 });
  }

  const allowed = await canAccessRoom(user, roomId);
  if (!allowed) {
    return NextResponse.json({ error: "Δεν επιτρέπεται η πρόσβαση σε αυτή την αίθουσα." }, { status: 403 });
  }

  const state = getOrCreateRoom(roomId);

  if (action === "join") {
    const participant: RoomParticipant = {
      userId: user.id,
      name: user.name,
      role: user.role,
      avatarColor: user.avatarColor,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
      handRaised: false,
    };
    state.participants.set(user.id, participant);
    const otherIds = Array.from(state.participants.keys()).filter((id) => id !== user.id);

    if (otherIds.length > 0) {
      emitRealtime("classroom:join", { roomId, participant }, otherIds);
    }

    return NextResponse.json({
      participants: Array.from(state.participants.values()),
      chat: state.chat.slice(-80),
      iceServers: getIceServers(),
    });
  }

  if (action === "heartbeat") {
    const existing = state.participants.get(user.id);
    if (existing) existing.lastSeen = Date.now();
    return NextResponse.json({ ok: true, count: state.participants.size });
  }

  if (action === "leave") {
    state.participants.delete(user.id);
    const remainingIds = Array.from(state.participants.keys());
    if (remainingIds.length > 0) {
      emitRealtime("classroom:leave", { roomId, userId: user.id }, remainingIds);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "signal") {
    const targetUserId = String(body.targetUserId || "");
    if (!targetUserId || !state.participants.has(targetUserId)) {
      return NextResponse.json({ error: "Ο αποδέκτης δεν είναι συνδεδεμένος." }, { status: 404 });
    }
    emitRealtime(
      "classroom:signal",
      {
        roomId,
        fromUserId: user.id,
        fromName: user.name,
        fromRole: user.role,
        signalType: body.signalType, // offer | answer | ice
        data: body.data,
      },
      [targetUserId]
    );
    return NextResponse.json({ ok: true });
  }

  if (action === "hand") {
    const existing = state.participants.get(user.id);
    const raised = Boolean(body.raised);
    if (existing) existing.handRaised = raised;
    const allIds = Array.from(state.participants.keys());
    emitRealtime(
      "classroom:hand",
      { roomId, userId: user.id, name: user.name, raised },
      allIds
    );
    return NextResponse.json({ ok: true });
  }

  if (action === "chat") {
    const content = String(body.content || "").trim();
    if (!content) return NextResponse.json({ error: "Κενό μήνυμα." }, { status: 400 });
    const msg: RoomChatMsg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: user.id,
      senderName: user.name,
      senderRole: user.role,
      avatarColor: user.avatarColor,
      content: content.slice(0, 1200),
      createdAt: new Date().toISOString(),
    };
    state.chat.push(msg);
    if (state.chat.length > 150) state.chat = state.chat.slice(-150);

    const allIds = Array.from(state.participants.keys());
    emitRealtime("classroom:chat", { roomId, message: msg }, allIds);
    return NextResponse.json({ message: msg }, { status: 201 });
  }

  return NextResponse.json({ error: "Μη έγκυρη ενέργεια." }, { status: 400 });
}
