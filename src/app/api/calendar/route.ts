import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireAuth, requireTeacher } from "@/lib/auth";
import { createNotifications, getClassStudentIds } from "@/lib/notifications";
import { emitRealtime } from "@/lib/realtime";

const createEventSchema = z.object({
  title: z.string().min(2).max(160),
  type: z.enum([
    "INDIVIDUAL_LESSON",
    "GROUP_LESSON",
    "EXAM",
    "HOMEWORK_DEADLINE",
    "MEETING",
    "HOLIDAY",
    "CUSTOM",
  ]),
  startTime: z.string(),
  endTime: z.string(),
  allDay: z.boolean().optional(),
  timezone: z.string().optional(),
  recurrenceRule: z.enum(["NONE", "DAILY", "WEEKLY", "BIWEEKLY"]).optional(),
  recurrenceUntil: z.string().nullable().optional(),
  classId: z.string().nullable().optional(),
  studentId: z.string().nullable().optional(),
  topic: z.string().optional(),
  location: z.string().optional(),
  meetingUrl: z.string().optional(),
  description: z.string().optional(),
  objectives: z.string().optional(),
  sharedNotes: z.string().optional(),
  privateTeacherNotes: z.string().optional(),
  reminderMinutes: z.number().int().min(0).max(10080).optional(),
  allowConflictOverride: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isTeacher = user.role === "TEACHER";
  const typeFilter = req.nextUrl.searchParams.get("type");
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const events = await prisma.calendarEvent.findMany({
    where: {
      ...(isTeacher
        ? {}
        : {
            OR: [
              { studentId: user.id },
              { classId: { in: user.enrolledClassIds } },
              { type: "HOLIDAY" },
            ],
          }),
      ...(typeFilter && typeFilter !== "ALL" ? { type: typeFilter } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { topic: { contains: q } },
              { description: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      classGroup: {
        select: {
          id: true,
          name: true,
          color: true,
          enrollments: {
            include: { student: { select: { id: true, name: true, avatarColor: true } } },
          },
        },
      },
      student: { select: { id: true, name: true, avatarColor: true } },
      attendance: isTeacher
        ? { include: { student: { select: { id: true, name: true } } } }
        : { where: { studentId: user.id } },
      rescheduleRequests: isTeacher
        ? {
            include: { student: { select: { id: true, name: true } } },
            orderBy: { createdAt: "desc" },
          }
        : {
            where: { studentId: user.id },
            orderBy: { createdAt: "desc" },
          },
      questions: {
        include: { author: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      assignments: {
        select: { id: true, title: true, dueDate: true, maxMarks: true },
      },
    },
    orderBy: { startTime: "asc" },
  });

  // Strip private teacher notes for students!
  const safeEvents = events.map((ev) => ({
    ...ev,
    privateTeacherNotes: isTeacher ? ev.privateTeacherNotes : "",
  }));

  // Expand recurring events as virtual instances (up to 60 days ahead)
  const expanded: Array<(typeof safeEvents)[number] & { isRecurrenceInstance?: boolean; sourceEventId?: string }> = [];
  const horizon = new Date(Date.now() + 1000 * 60 * 60 * 24 * 60);

  for (const ev of safeEvents) {
    expanded.push(ev);
    if (ev.recurrenceRule && ev.recurrenceRule !== "NONE") {
      const stepDays =
        ev.recurrenceRule === "DAILY" ? 1 : ev.recurrenceRule === "WEEKLY" ? 7 : 14;
      const until = ev.recurrenceUntil ? new Date(ev.recurrenceUntil) : horizon;
      const maxEnd = until < horizon ? until : horizon;
      const durationMs = new Date(ev.endTime).getTime() - new Date(ev.startTime).getTime();

      let nextStart = new Date(ev.startTime);
      let count = 0;
      while (count < 24) {
        nextStart = new Date(nextStart.getTime() + stepDays * 86400_000);
        if (nextStart > maxEnd) break;
        count++;
        expanded.push({
          ...ev,
          id: `${ev.id}__r${count}`,
          sourceEventId: ev.id,
          isRecurrenceInstance: true,
          startTime: nextStart,
          endTime: new Date(nextStart.getTime() + durationMs),
        });
      }
    }
  }

  return NextResponse.json({ events: expanded });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => null);
  const parsed = createEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid event data." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const start = new Date(d.startTime);
  const end = new Date(d.endTime);

  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
    return NextResponse.json({ error: "Invalid start or end time." }, { status: 400 });
  }

  // Conflict detection (exclude all-day holidays and homework deadline markers)
  if (!d.allowConflictOverride && !d.allDay && d.type !== "HOMEWORK_DEADLINE" && d.type !== "HOLIDAY") {
    const conflicts = await prisma.calendarEvent.findMany({
      where: {
        status: { not: "CANCELLED" },
        allDay: false,
        type: { notIn: ["HOMEWORK_DEADLINE", "HOLIDAY"] },
        startTime: { lt: end },
        endTime: { gt: start },
      },
      select: { id: true, title: true, startTime: true, endTime: true },
    });

    if (conflicts.length > 0) {
      return NextResponse.json(
        {
          error: `Scheduling conflict detected with "${conflicts[0].title}".`,
          conflicts,
          code: "CONFLICT",
        },
        { status: 409 }
      );
    }
  }

  const created = await prisma.calendarEvent.create({
    data: {
      title: d.title,
      type: d.type,
      startTime: start,
      endTime: end,
      allDay: d.allDay ?? false,
      timezone: d.timezone || user.timezone,
      recurrenceRule: d.recurrenceRule ?? "NONE",
      recurrenceUntil: d.recurrenceUntil ? new Date(d.recurrenceUntil) : null,
      classId: d.classId || null,
      studentId: d.studentId || null,
      topic: d.topic ?? "",
      location: d.location ?? "",
      meetingUrl: d.meetingUrl ?? "",
      description: d.description ?? "",
      objectives: d.objectives ?? "",
      sharedNotes: d.sharedNotes ?? "",
      privateTeacherNotes: d.privateTeacherNotes ?? "",
      reminderMinutes: d.reminderMinutes ?? 30,
      createdById: user.id,
    },
  });

  // Notify affected students
  const recipientIds: string[] = [];
  if (created.studentId) recipientIds.push(created.studentId);
  if (created.classId) {
    recipientIds.push(...(await getClassStudentIds(created.classId)));
  }

  if (recipientIds.length > 0) {
    await createNotifications({
      userIds: recipientIds,
      category: "LESSON",
      title: `Νέο μάθημα: ${created.title}`,
      body: `${start.toLocaleString("el-GR", { dateStyle: "medium", timeStyle: "short" })}${created.topic ? ` · ${created.topic}` : ""}`,
      linkUrl: "/calendar",
      groupKey: "lessons",
    });
  }

  await recordAuditLog({
    actorId: user.id,
    action: "CALENDAR_EVENT_CREATED",
    entityType: "CALENDAR_EVENT",
    entityId: created.id,
    details: { title: created.title, type: created.type },
  });

  emitRealtime("calendar:updated", { eventId: created.id });

  return NextResponse.json({ event: created }, { status: 201 });
}
