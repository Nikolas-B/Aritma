import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { error } = await requireTeacher();
  if (error) return error;

  const classId = req.nextUrl.searchParams.get("classId");
  const exportCsv = req.nextUrl.searchParams.get("export") === "csv";

  const [students, assignments, quizzes, classes] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: "STUDENT",
        ...(classId && classId !== "ALL"
          ? { enrollments: { some: { classId } } }
          : {}),
      },
      include: {
        enrollments: { include: { classGroup: { select: { id: true, name: true } } } },
        submissions: true,
        quizAttempts: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.assignment.findMany({
      where: {
        status: "PUBLISHED",
        ...(classId && classId !== "ALL" ? { classId } : {}),
      },
      orderBy: { dueDate: "asc" },
      select: { id: true, title: true, maxMarks: true, dueDate: true, classId: true, topic: true },
    }),
    prisma.quiz.findMany({
      where: {
        published: true,
        ...(classId && classId !== "ALL" ? { classId } : {}),
      },
      include: { questions: { select: { points: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.classGroup.findMany({
      where: { archived: false },
      select: { id: true, name: true, code: true, color: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const columns = [
    ...assignments.map((a) => ({
      id: a.id,
      kind: "ASSIGNMENT" as const,
      title: a.title,
      maxMarks: a.maxMarks,
      topic: a.topic,
    })),
    ...quizzes.map((q) => ({
      id: q.id,
      kind: "QUIZ" as const,
      title: q.title,
      maxMarks: q.questions.reduce((s, x) => s + x.points, 0) || 10,
      topic: q.topic,
    })),
  ];

  const rows = students.map((s) => {
    const cells: Record<
      string,
      { score: number | null; max: number; status: string }
    > = {};
    let totalPct = 0;
    let gradedCount = 0;

    for (const a of assignments) {
      const sub = s.submissions.find((x) => x.assignmentId === a.id);
      const score = sub?.grade ?? null;
      cells[a.id] = {
        score,
        max: a.maxMarks,
        status: sub?.status ?? "NOT_STARTED",
      };
      if (score !== null && a.maxMarks > 0) {
        totalPct += (score / a.maxMarks) * 100;
        gradedCount++;
      }
    }

    for (const q of quizzes) {
      const max = q.questions.reduce((acc, x) => acc + x.points, 0) || 10;
      const attempt = s.quizAttempts.find((x) => x.quizId === q.id);
      const score = attempt ? attempt.totalScore : null;
      cells[q.id] = {
        score,
        max,
        status: attempt?.status ?? "NOT_STARTED",
      };
      if (score !== null && max > 0) {
        totalPct += (score / max) * 100;
        gradedCount++;
      }
    }

    return {
      studentId: s.id,
      name: s.name,
      email: s.email,
      status: s.status,
      avatarColor: s.avatarColor,
      classes: s.enrollments.map((e) => e.classGroup.name),
      averagePct: gradedCount > 0 ? Math.round(totalPct / gradedCount) : null,
      cells,
    };
  });

  if (exportCsv) {
    const header = [
      "Student",
      "Email",
      "Average (%)",
      ...columns.map((c) => `"${c.title} (/${c.maxMarks})"`),
    ].join(",");
    const csvRows = rows.map((r) =>
      [
        `"${r.name}"`,
        `"${r.email}"`,
        r.averagePct ?? "",
        ...columns.map((c) => r.cells[c.id]?.score ?? ""),
      ].join(",")
    );
    return new NextResponse([header, ...csvRows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aritma-gradebook.csv"`,
      },
    });
  }

  return NextResponse.json({ columns, rows, classes });
}
