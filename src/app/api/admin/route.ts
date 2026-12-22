import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/auth";

export async function GET() {
  const { error } = await requireTeacher();
  if (error) return error;

  const [
    auditLogs,
    invitations,
    rescheduleRequests,
    activeSessions,
    counts,
  ] = await Promise.all([
    prisma.auditLog.findMany({
      include: { actor: { select: { id: true, name: true, email: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.invitation.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.rescheduleRequest.findMany({
      include: {
        student: { select: { id: true, name: true, email: true } },
        event: { select: { id: true, title: true, startTime: true, endTime: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.session.count({ where: { expiresAt: { gt: new Date() } } }),
    Promise.all([
      prisma.user.count({ where: { role: "STUDENT", status: "ACTIVE" } }),
      prisma.classGroup.count({ where: { archived: false } }),
      prisma.assignment.count(),
      prisma.storedFile.count(),
      prisma.resource.count(),
    ]),
  ]);

  return NextResponse.json({
    auditLogs,
    invitations,
    rescheduleRequests,
    stats: {
      activeSessions,
      activeStudents: counts[0],
      activeClasses: counts[1],
      totalAssignments: counts[2],
      privateFilesCount: counts[3],
      totalResources: counts[4],
    },
    securityPolicy: {
      inviteOnlyRegistration: true,
      studentDirectMessagingDisabled: process.env.ALLOW_STUDENT_DM !== "true",
      privateAuthorizedStorage: true,
      sessionHttpOnly: true,
    },
  });
}
