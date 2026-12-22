import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireTeacher } from "@/lib/auth";
import { createNotifications, getClassStudentIds } from "@/lib/notifications";
import { emitRealtime } from "@/lib/realtime";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const { id } = await context.params;
  const sourceId = id.split("__r")[0];
  const existing = await prisma.calendarEvent.findUnique({ where: { id: sourceId } });
  if (!existing) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));

  // Handle attendance update
  if (Array.isArray(body.attendance)) {
    for (const item of body.attendance) {
      if (!item.studentId || !item.status) continue;
      await prisma.attendanceRecord.upsert({
        where: {
          eventId_studentId: { eventId: sourceId, studentId: item.studentId },
        },
        update: { status: item.status, notes: item.notes ?? "", recordedAt: new Date() },
        create: {
          eventId: sourceId,
          studentId: item.studentId,
          status: item.status,
          notes: item.notes ?? "",
        },
      });
    }
    return NextResponse.json({ ok: true });
  }

  const newStart = body.startTime ? new Date(body.startTime) : existing.startTime;
  const newEnd = body.endTime ? new Date(body.endTime) : existing.endTime;

  // Conflict check on time move
  if (
    (body.startTime || body.endTime) &&
    !body.allowConflictOverride &&
    !existing.allDay &&
    existing.type !== "HOMEWORK_DEADLINE" &&
    existing.type !== "HOLIDAY"
  ) {
    const conflicts = await prisma.calendarEvent.findMany({
      where: {
        id: { not: sourceId },
        status: { not: "CANCELLED" },
        allDay: false,
        type: { notIn: ["HOMEWORK_DEADLINE", "HOLIDAY"] },
        startTime: { lt: newEnd },
        endTime: { gt: newStart },
      },
      select: { id: true, title: true, startTime: true, endTime: true },
    });
    if (conflicts.length > 0) {
      return NextResponse.json(
        {
          error: `Scheduling conflict with "${conflicts[0].title}".`,
          conflicts,
          code: "CONFLICT",
        },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.calendarEvent.update({
    where: { id: sourceId },
    data: {
      title: typeof body.title === "string" ? body.title : existing.title,
      type: typeof body.type === "string" ? body.type : existing.type,
      startTime: newStart,
      endTime: newEnd,
      allDay: typeof body.allDay === "boolean" ? body.allDay : existing.allDay,
      topic: typeof body.topic === "string" ? body.topic : existing.topic,
      location: typeof body.location === "string" ? body.location : existing.location,
      meetingUrl: typeof body.meetingUrl === "string" ? body.meetingUrl : existing.meetingUrl,
      description: typeof body.description === "string" ? body.description : existing.description,
      objectives: typeof body.objectives === "string" ? body.objectives : existing.objectives,
      sharedNotes: typeof body.sharedNotes === "string" ? body.sharedNotes : existing.sharedNotes,
      workedExamplesJson:
        typeof body.workedExamplesJson === "string"
          ? body.workedExamplesJson
          : existing.workedExamplesJson,
      privateTeacherNotes:
        typeof body.privateTeacherNotes === "string"
          ? body.privateTeacherNotes
          : existing.privateTeacherNotes,
      summaryPublished:
        typeof body.summaryPublished === "boolean"
          ? body.summaryPublished
          : existing.summaryPublished,
      status: typeof body.status === "string" ? body.status : existing.status,
      recurrenceRule:
        typeof body.recurrenceRule === "string" ? body.recurrenceRule : existing.recurrenceRule,
    },
  });

  if (body.startTime || body.status === "CANCELLED") {
    const recipientIds: string[] = [];
    if (updated.studentId) recipientIds.push(updated.studentId);
    if (updated.classId) {
      recipientIds.push(...(await getClassStudentIds(updated.classId)));
    }
    if (recipientIds.length > 0) {
      await createNotifications({
        userIds: recipientIds,
        category: "LESSON",
        title:
          updated.status === "CANCELLED"
            ? `Cancelled: ${updated.title}`
            : `Updated: ${updated.title}`,
        body:
          updated.status === "CANCELLED"
            ? "This scheduled lesson has been cancelled."
            : `Rescheduled to ${newStart.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.`,
        linkUrl: "/calendar",
        groupKey: "lessons",
      });
    }
  }

  await recordAuditLog({
    actorId: user.id,
    action: "CALENDAR_EVENT_UPDATED",
    entityType: "CALENDAR_EVENT",
    entityId: updated.id,
  });

  emitRealtime("calendar:updated", { eventId: updated.id });
  return NextResponse.json({ event: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const { id } = await context.params;
  const sourceId = id.split("__r")[0];

  await prisma.calendarEvent.delete({ where: { id: sourceId } }).catch(() => null);
  await recordAuditLog({
    actorId: user.id,
    action: "CALENDAR_EVENT_DELETED",
    entityType: "CALENDAR_EVENT",
    entityId: sourceId,
  });
  emitRealtime("calendar:updated", { deletedId: sourceId });
  return NextResponse.json({ ok: true });
}
