import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

function formatIcsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const events = await prisma.calendarEvent.findMany({
    where:
      user.role === "TEACHER"
        ? { status: { not: "CANCELLED" } }
        : {
            status: { not: "CANCELLED" },
            OR: [
              { studentId: user.id },
              { classId: { in: user.enrolledClassIds } },
              { type: "HOLIDAY" },
            ],
          },
    orderBy: { startTime: "asc" },
  });

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aritma//Mathematics Connected//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:Aritma — ${escapeIcs(user.name)}`,
  ];

  for (const ev of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.id}@aritma.edu`);
    lines.push(`DTSTAMP:${formatIcsDate(new Date())}`);
    lines.push(`DTSTART:${formatIcsDate(new Date(ev.startTime))}`);
    lines.push(`DTEND:${formatIcsDate(new Date(ev.endTime))}`);
    lines.push(`SUMMARY:${escapeIcs(ev.title)}`);
    if (ev.description || ev.topic) {
      lines.push(
        `DESCRIPTION:${escapeIcs([ev.topic ? `Topic: ${ev.topic}` : "", ev.description, ev.meetingUrl ? `Meeting: ${ev.meetingUrl}` : ""].filter(Boolean).join("\n"))}`
      );
    }
    if (ev.location) {
      lines.push(`LOCATION:${escapeIcs(ev.location)}`);
    }
    if (ev.recurrenceRule === "DAILY") lines.push("RRULE:FREQ=DAILY");
    if (ev.recurrenceRule === "WEEKLY") lines.push("RRULE:FREQ=WEEKLY");
    if (ev.recurrenceRule === "BIWEEKLY") lines.push("RRULE:FREQ=WEEKLY;INTERVAL=2");
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return new NextResponse(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="aritma-calendar.ics"`,
    },
  });
}
