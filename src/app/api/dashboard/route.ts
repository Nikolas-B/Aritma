import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const nextWeek = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 10);

  // Unread messages count
  const memberships = await prisma.conversationParticipant.findMany({
    where: { userId: user.id },
    select: { conversationId: true, lastReadAt: true },
  });
  let unreadMessages = 0;
  for (const m of memberships) {
    const cnt = await prisma.message.count({
      where: {
        conversationId: m.conversationId,
        senderId: { not: user.id },
        createdAt: { gt: m.lastReadAt },
      },
    });
    unreadMessages += cnt;
  }

  const unreadNotifications = await prisma.notification.count({
    where: { userId: user.id, readAt: null },
  });

  if (user.role === "TEACHER") {
    const [
      todaysLessons,
      upcomingEvents,
      awaitingGrading,
      pendingRescheduleRequests,
      recentAnnouncements,
      classes,
      activeStudents,
      recentSubmissions,
    ] = await Promise.all([
      prisma.calendarEvent.findMany({
        where: {
          startTime: { gte: startOfToday, lte: endOfToday },
          status: { not: "CANCELLED" },
        },
        include: {
          classGroup: { select: { id: true, name: true, color: true } },
          student: { select: { id: true, name: true } },
        },
        orderBy: { startTime: "asc" },
      }),
      prisma.calendarEvent.findMany({
        where: {
          startTime: { gt: endOfToday, lte: nextWeek },
          status: { not: "CANCELLED" },
        },
        include: {
          classGroup: { select: { id: true, name: true, color: true } },
          student: { select: { id: true, name: true } },
        },
        orderBy: { startTime: "asc" },
        take: 6,
      }),
      prisma.assignmentSubmission.findMany({
        where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
        include: {
          student: { select: { id: true, name: true, avatarColor: true } },
          assignment: { select: { id: true, title: true, maxMarks: true, dueDate: true } },
        },
        orderBy: { submittedAt: "desc" },
        take: 8,
      }),
      prisma.rescheduleRequest.findMany({
        where: { status: "PENDING" },
        include: {
          student: { select: { id: true, name: true } },
          event: { select: { id: true, title: true, startTime: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.announcement.findMany({
        where: { archived: false },
        include: {
          targetClass: { select: { name: true } },
          _count: { select: { reads: true, comments: true } },
        },
        orderBy: [{ pinned: "desc" }, { publishAt: "desc" }],
        take: 4,
      }),
      prisma.classGroup.findMany({
        where: { archived: false },
        include: {
          _count: { select: { enrollments: true, assignments: true } },
          assignments: {
            include: {
              submissions: { select: { grade: true, status: true } },
            },
          },
        },
      }),
      prisma.user.count({ where: { role: "STUDENT", status: "ACTIVE" } }),
      prisma.assignmentSubmission.findMany({
        include: {
          student: { select: { id: true, name: true, avatarColor: true } },
          assignment: { select: { id: true, title: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
    ]);

    const classSummaries = classes.map((c) => {
      const graded = c.assignments.flatMap((a) =>
        a.submissions
          .filter((s) => s.grade !== null)
          .map((s) => ((s.grade ?? 0) / (a.maxMarks || 20)) * 100)
      );
      const avgPct = graded.length
        ? Math.round(graded.reduce((a, b) => a + b, 0) / graded.length)
        : null;
      return {
        id: c.id,
        name: c.name,
        code: c.code,
        color: c.color,
        studentCount: c._count.enrollments,
        assignmentCount: c._count.assignments,
        averagePct: avgPct,
      };
    });

    return NextResponse.json({
      role: "TEACHER",
      stats: {
        todaysLessonsCount: todaysLessons.length,
        awaitingGradingCount: awaitingGrading.length,
        unreadMessages,
        unreadNotifications,
        activeStudents,
        pendingRequestsCount: pendingRescheduleRequests.length,
      },
      todaysLessons,
      upcomingEvents,
      awaitingGrading,
      pendingRescheduleRequests,
      recentAnnouncements,
      classSummaries,
      recentActivity: recentSubmissions,
    });
  }

  // STUDENT dashboard — strictly scoped to student & enrolled classes
  const classIds = user.enrolledClassIds;

  const [
    upcomingLessons,
    assignments,
    announcements,
    recentResources,
    goals,
    attendanceRecords,
  ] = await Promise.all([
    prisma.calendarEvent.findMany({
      where: {
        startTime: { gte: startOfToday, lte: nextWeek },
        status: { not: "CANCELLED" },
        type: { in: ["INDIVIDUAL_LESSON", "GROUP_LESSON", "EXAM"] },
        OR: [{ studentId: user.id }, { classId: { in: classIds } }],
      },
      include: {
        classGroup: { select: { id: true, name: true, color: true } },
      },
      orderBy: { startTime: "asc" },
      take: 6,
    }),
    prisma.assignment.findMany({
      where: {
        status: "PUBLISHED",
        availableFrom: { lte: now },
        OR: [{ studentId: user.id }, { classId: { in: classIds } }],
      },
      include: {
        classGroup: { select: { name: true, color: true } },
        submissions: {
          where: { studentId: user.id },
        },
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.announcement.findMany({
      where: {
        archived: false,
        publishAt: { lte: now },
        OR: [
          { targetType: "ALL" },
          { targetStudentId: user.id },
          { targetClassId: { in: classIds } },
        ],
      },
      include: {
        targetClass: { select: { name: true } },
        reads: { where: { userId: user.id } },
      },
      orderBy: [{ pinned: "desc" }, { publishAt: "desc" }],
      take: 4,
    }),
    prisma.resource.findMany({
      where: {
        OR: [
          { isPublicToAllStudents: true },
          { studentId: user.id },
          { classId: { in: classIds } },
        ],
      },
      include: {
        classGroup: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.learningGoal.findMany({
      where: { studentId: user.id },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.attendanceRecord.findMany({
      where: { studentId: user.id },
    }),
  ]);

  const enrichedAssignments = assignments.map((a) => {
    const sub = a.submissions[0] ?? null;
    const isOverdue =
      new Date(a.dueDate) < now &&
      (!sub || ["NOT_STARTED", "IN_PROGRESS"].includes(sub.status));
    return {
      id: a.id,
      title: a.title,
      topic: a.topic,
      dueDate: a.dueDate,
      maxMarks: a.maxMarks,
      className: a.classGroup?.name ?? "Personal",
      status: isOverdue ? "OVERDUE" : (sub?.status ?? "NOT_STARTED"),
      grade: sub?.grade ?? null,
      feedback: sub?.feedback ?? "",
      gradedAt: sub?.gradedAt ?? null,
    };
  });

  const pendingAssignments = enrichedAssignments.filter((a) =>
    ["NOT_STARTED", "IN_PROGRESS", "REVISION_REQUESTED", "OVERDUE"].includes(a.status)
  );
  const completedAssignments = enrichedAssignments.filter((a) =>
    ["SUBMITTED", "UNDER_REVIEW", "GRADED"].includes(a.status)
  );
  const latestGrades = enrichedAssignments
    .filter((a) => a.grade !== null)
    .sort((a, b) => (b.gradedAt?.getTime() ?? 0) - (a.gradedAt?.getTime() ?? 0))
    .slice(0, 4);

  const avgGradePct = latestGrades.length
    ? Math.round(
        latestGrades.reduce((sum, a) => sum + ((a.grade ?? 0) / a.maxMarks) * 100, 0) /
          latestGrades.length
      )
    : null;

  const attendanceRate = attendanceRecords.length
    ? Math.round(
        (attendanceRecords.filter((r) => r.status === "PRESENT" || r.status === "LATE").length /
          attendanceRecords.length) *
          100
      )
    : 100;

  return NextResponse.json({
    role: "STUDENT",
    stats: {
      upcomingLessonsCount: upcomingLessons.length,
      pendingHomeworkCount: pendingAssignments.length,
      completedHomeworkCount: completedAssignments.length,
      unreadMessages,
      unreadNotifications,
      averageGradePct: avgGradePct,
      attendanceRate,
    },
    upcomingLessons,
    pendingAssignments,
    completedAssignments,
    latestGrades,
    recentAnnouncements: announcements,
    recentResources,
    goals,
  });
}
