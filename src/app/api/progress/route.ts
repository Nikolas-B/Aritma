import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isTeacher = user.role === "TEACHER";
  const requestedStudentId = req.nextUrl.searchParams.get("studentId");
  const exportCsv = req.nextUrl.searchParams.get("export") === "csv";

  const targetStudentId = isTeacher
    ? requestedStudentId || null
    : user.id;

  const students = isTeacher
    ? await prisma.user.findMany({
        where: { role: "STUDENT" },
        include: {
          enrollments: { include: { classGroup: { select: { id: true, name: true, color: true } } } },
          submissions: {
            include: {
              assignment: { select: { id: true, title: true, topic: true, maxMarks: true, dueDate: true } },
            },
            orderBy: { updatedAt: "asc" },
          },
          quizAttempts: {
            include: { quiz: { select: { id: true, title: true, topic: true } } },
            orderBy: { submittedAt: "asc" },
          },
          attendanceRecords: {
            include: { event: { select: { id: true, title: true, startTime: true } } },
            orderBy: { recordedAt: "desc" },
          },
          learningGoals: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { name: "asc" },
      })
    : await prisma.user.findMany({
        where: { id: user.id },
        include: {
          enrollments: { include: { classGroup: { select: { id: true, name: true, color: true } } } },
          submissions: {
            include: {
              assignment: { select: { id: true, title: true, topic: true, maxMarks: true, dueDate: true } },
            },
            orderBy: { updatedAt: "asc" },
          },
          quizAttempts: {
            include: { quiz: { select: { id: true, title: true, topic: true } } },
            orderBy: { submittedAt: "asc" },
          },
          attendanceRecords: {
            include: { event: { select: { id: true, title: true, startTime: true } } },
            orderBy: { recordedAt: "desc" },
          },
          learningGoals: { orderBy: { createdAt: "desc" } },
        },
      });

  const allAssignments = await prisma.assignment.findMany({
    where: { status: "PUBLISHED" },
    select: { id: true, classId: true, studentId: true, dueDate: true, topic: true, maxMarks: true },
  });

  const profiles = students.map((s) => {
    const classIds = s.enrollments.map((e) => e.classId);
    const assigned = allAssignments.filter(
      (a) => a.studentId === s.id || (a.classId && classIds.includes(a.classId))
    );
    const submittedCount = s.submissions.filter((sub) =>
      ["SUBMITTED", "UNDER_REVIEW", "GRADED"].includes(sub.status)
    ).length;
    const completionRate = assigned.length
      ? Math.round((submittedCount / assigned.length) * 100)
      : 100;

    // Topic mastery aggregation
    const topicScores = new Map<string, number[]>();
    const gradeTimeline: Array<{ label: string; pct: number; date: string; topic: string }> = [];

    for (const sub of s.submissions) {
      if (sub.grade !== null && sub.assignment.maxMarks > 0) {
        const pct = Math.round((sub.grade / sub.assignment.maxMarks) * 100);
        const topic = sub.assignment.topic || "General";
        topicScores.set(topic, [...(topicScores.get(topic) ?? []), pct]);
        gradeTimeline.push({
          label: sub.assignment.title,
          pct,
          date: (sub.gradedAt ?? sub.updatedAt).toISOString(),
          topic,
        });
      }
    }

    for (const qa of s.quizAttempts) {
      if (qa.maxScore > 0) {
        const pct = Math.round((qa.totalScore / qa.maxScore) * 100);
        const topic = qa.quiz.topic || "General";
        topicScores.set(topic, [...(topicScores.get(topic) ?? []), pct]);
        gradeTimeline.push({
          label: qa.quiz.title,
          pct,
          date: (qa.submittedAt ?? qa.startedAt).toISOString(),
          topic,
        });
      }
    }

    const topicMastery = Array.from(topicScores.entries()).map(([topic, scores]) => ({
      topic,
      averagePct: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      count: scores.length,
    }));

    const overallAveragePct = gradeTimeline.length
      ? Math.round(gradeTimeline.reduce((a, b) => a + b.pct, 0) / gradeTimeline.length)
      : null;

    const attendanceTotal = s.attendanceRecords.length;
    const attendancePresent = s.attendanceRecords.filter(
      (r) => r.status === "PRESENT" || r.status === "LATE"
    ).length;
    const attendanceRate = attendanceTotal
      ? Math.round((attendancePresent / attendanceTotal) * 100)
      : 100;

    const strengths = topicMastery.filter((t) => t.averagePct >= 80).map((t) => t.topic);
    const areasForGrowth = topicMastery.filter((t) => t.averagePct < 75).map((t) => t.topic);

    return {
      id: s.id,
      name: s.name,
      email: s.email,
      status: s.status,
      avatarColor: s.avatarColor,
      educationalLevel: s.educationalLevel,
      classes: s.enrollments.map((e) => e.classGroup),
      privateNotes: isTeacher ? s.privateNotes : "",
      completionRate,
      overallAveragePct,
      attendanceRate,
      topicMastery,
      gradeTimeline,
      strengths,
      areasForGrowth,
      recentFeedback: s.submissions
        .filter((sub) => sub.feedback)
        .slice(-5)
        .reverse()
        .map((sub) => ({
          assignmentTitle: sub.assignment.title,
          grade: sub.grade,
          maxMarks: sub.assignment.maxMarks,
          feedback: sub.feedback,
          date: sub.gradedAt ?? sub.updatedAt,
        })),
      attendanceHistory: s.attendanceRecords.slice(0, 10),
      goals: s.learningGoals,
    };
  });

  if (exportCsv && isTeacher) {
    const header = [
      "Student",
      "Email",
      "Level",
      "Status",
      "Average (%)",
      "Completion (%)",
      "Attendance (%)",
      "Strengths",
      "Areas to Improve",
    ].join(",");
    const rows = profiles.map((p) =>
      [
        `"${p.name}"`,
        `"${p.email}"`,
        `"${p.educationalLevel}"`,
        p.status,
        p.overallAveragePct ?? "",
        p.completionRate,
        p.attendanceRate,
        `"${p.strengths.join("; ")}"`,
        `"${p.areasForGrowth.join("; ")}"`,
      ].join(",")
    );
    return new NextResponse([header, ...rows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aritma-progress-report.csv"`,
      },
    });
  }

  const selected = targetStudentId
    ? profiles.find((p) => p.id === targetStudentId) ?? profiles[0] ?? null
    : profiles[0] ?? null;

  return NextResponse.json({
    students: profiles,
    selected,
  });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));

  // Teacher saving private observation on a student
  if (body.action === "save_notes") {
    if (user.role !== "TEACHER") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    await prisma.user.update({
      where: { id: String(body.studentId) },
      data: { privateNotes: String(body.privateNotes || "") },
    });
    return NextResponse.json({ ok: true });
  }

  // Student creating or updating a personal learning goal
  if (body.action === "create_goal") {
    const title = String(body.title || "").trim();
    if (!title) return NextResponse.json({ error: "Goal title required." }, { status: 400 });
    const goal = await prisma.learningGoal.create({
      data: {
        studentId: user.role === "TEACHER" && body.studentId ? String(body.studentId) : user.id,
        title,
        topic: String(body.topic || "General"),
        targetDate: body.targetDate ? new Date(body.targetDate) : null,
        progressPct: Number(body.progressPct ?? 0),
      },
    });
    return NextResponse.json({ goal }, { status: 201 });
  }

  if (body.action === "update_goal") {
    const goal = await prisma.learningGoal.findUnique({ where: { id: String(body.id) } });
    if (!goal || (goal.studentId !== user.id && user.role !== "TEACHER")) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const progressPct = Math.max(0, Math.min(100, Number(body.progressPct ?? goal.progressPct)));
    const updated = await prisma.learningGoal.update({
      where: { id: goal.id },
      data: {
        progressPct,
        completed: typeof body.completed === "boolean" ? body.completed : progressPct >= 100,
      },
    });
    return NextResponse.json({ goal: updated });
  }

  if (body.action === "delete_goal") {
    const goal = await prisma.learningGoal.findUnique({ where: { id: String(body.id) } });
    if (!goal || (goal.studentId !== user.id && user.role !== "TEACHER")) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    await prisma.learningGoal.delete({ where: { id: goal.id } });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
