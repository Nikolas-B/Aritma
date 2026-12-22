import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTeacher } from "@/lib/auth";
import { createNotifications, getTeacherIds } from "@/lib/notifications";
import { emitRealtime } from "@/lib/realtime";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  const sourceId = id.split("__r")[0];
  const ev = await prisma.calendarEvent.findUnique({ where: { id: sourceId } });
  if (!ev) return NextResponse.json({ error: "Event not found." }, { status: 404 });

  if (
    user.role === "STUDENT" &&
    ev.studentId !== user.id &&
    (!ev.classId || !user.enrolledClassIds.includes(ev.classId))
  ) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const requestType = body.requestType === "CANCEL" ? "CANCEL" : "RESCHEDULE";
  const reason = String(body.reason || "").trim();
  if (reason.length < 3) {
    return NextResponse.json({ error: "Please provide a brief reason." }, { status: 400 });
  }

  const created = await prisma.rescheduleRequest.create({
    data: {
      eventId: sourceId,
      studentId: user.id,
      requestType,
      proposedStart: body.proposedStart ? new Date(body.proposedStart) : null,
      proposedEnd: body.proposedEnd ? new Date(body.proposedEnd) : null,
      reason,
      status: "PENDING",
    },
  });

  await prisma.calendarEvent.update({
    where: { id: sourceId },
    data: { status: "RESCHEDULE_REQUESTED" },
  });

  const teacherIds = await getTeacherIds();
  await createNotifications({
    userIds: teacherIds,
    category: "LESSON",
    title: `${requestType === "CANCEL" ? "Cancellation" : "Reschedule"} request`,
    body: `${user.name} requested a change for "${ev.title}": ${reason}`,
    linkUrl: "/calendar",
    groupKey: "calendar",
  });

  emitRealtime("calendar:updated", { eventId: sourceId });
  return NextResponse.json({ request: created }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  // Resolve a reschedule request (teacher only) where id = requestId
  const { error } = await requireTeacher();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.rescheduleRequest.findUnique({
    where: { id },
    include: { event: true },
  });
  if (!existing) return NextResponse.json({ error: "Request not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const decision = body.status === "APPROVED" ? "APPROVED" : "DECLINED";
  const teacherResponse = String(body.teacherResponse || "");

  const updated = await prisma.rescheduleRequest.update({
    where: { id },
    data: {
      status: decision,
      teacherResponse,
      resolvedAt: new Date(),
    },
  });

  if (decision === "APPROVED") {
    if (existing.requestType === "CANCEL") {
      await prisma.calendarEvent.update({
        where: { id: existing.eventId },
        data: { status: "CANCELLED" },
      });
    } else if (existing.proposedStart) {
      const durationMs =
        new Date(existing.event.endTime).getTime() - new Date(existing.event.startTime).getTime();
      const newEnd =
        existing.proposedEnd ?? new Date(existing.proposedStart.getTime() + durationMs);
      await prisma.calendarEvent.update({
        where: { id: existing.eventId },
        data: {
          startTime: existing.proposedStart,
          endTime: newEnd,
          status: "SCHEDULED",
        },
      });
    }
  } else {
    await prisma.calendarEvent.update({
      where: { id: existing.eventId },
      data: { status: "SCHEDULED" },
    });
  }

  await createNotifications({
    userIds: [existing.studentId],
    category: "LESSON",
    title: `Request ${decision.toLowerCase()}: ${existing.event.title}`,
    body: teacherResponse || `Your ${existing.requestType.toLowerCase()} request was ${decision.toLowerCase()}.`,
    linkUrl: "/calendar",
    groupKey: "lessons",
  });

  emitRealtime("calendar:updated", { eventId: existing.eventId });
  return NextResponse.json({ request: updated });
}
