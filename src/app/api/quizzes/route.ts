import { NextRequest, NextResponse } from "next/server";
import { create, all } from "mathjs";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTeacher } from "@/lib/auth";
import { createNotifications, getClassStudentIds, getTeacherIds } from "@/lib/notifications";

const math = create(all);

function checkMathExpressionEquivalence(studentExpr: string, expectedExpr: string): boolean {
  const s = studentExpr.trim().replace(/\s+/g, "");
  const e = expectedExpr.trim().replace(/\s+/g, "");
  if (!s || !e) return false;
  if (s.toLowerCase() === e.toLowerCase()) return true;

  try {
    const compiledStudent = math.compile(studentExpr);
    const compiledExpected = math.compile(expectedExpr);
    const testPoints = [-2.3, -0.7, 0.5, 1.4, 3.1];
    let matched = 0;
    for (const x of testPoints) {
      const sv = Number(compiledStudent.evaluate({ x, t: x, y: 1.2 }));
      const ev = Number(compiledExpected.evaluate({ x, t: x, y: 1.2 }));
      if (!isFinite(sv) || !isFinite(ev)) continue;
      if (Math.abs(sv - ev) > 1e-4) return false;
      matched++;
    }
    return matched >= 3;
  } catch {
    return false;
  }
}

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isTeacher = user.role === "TEACHER";

  const quizzes = await prisma.quiz.findMany({
    where: isTeacher
      ? {}
      : {
          published: true,
          OR: [
            { studentId: user.id },
            { classId: { in: user.enrolledClassIds } },
            { classId: null, studentId: null },
          ],
        },
    include: {
      classGroup: { select: { id: true, name: true, color: true } },
      questions: { orderBy: { orderIndex: "asc" } },
      attempts: isTeacher
        ? {
            include: { student: { select: { id: true, name: true, avatarColor: true } } },
            orderBy: { submittedAt: "desc" },
          }
        : {
            where: { studentId: user.id },
            orderBy: { submittedAt: "desc" },
          },
    },
    orderBy: { createdAt: "desc" },
  });

  // Hide correct answers from students who have not yet submitted an attempt
  const sanitized = quizzes.map((q) => {
    const hasSubmitted = q.attempts.length > 0;
    return {
      ...q,
      questions: q.questions.map((qn) => ({
        ...qn,
        correctAnswer: isTeacher || hasSubmitted ? qn.correctAnswer : "",
        explanation: isTeacher || hasSubmitted ? qn.explanation : "",
      })),
    };
  });

  return NextResponse.json({ quizzes: sanitized });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));

  // Student submitting a quiz attempt
  if (body.action === "submit_attempt") {
    if (user.role !== "STUDENT") {
      return NextResponse.json({ error: "Only students submit quiz attempts." }, { status: 403 });
    }
    const quizId = String(body.quizId || "");
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: true },
    });
    if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });

    const answers: Record<string, string> = body.answers ?? {};
    let autoScore = 0;
    let maxScore = 0;
    let hasWritten = false;

    for (const q of quiz.questions) {
      maxScore += q.points;
      const ans = String(answers[q.id] ?? "").trim();
      if (q.type === "WRITTEN" || q.type === "MULTI_PART") {
        hasWritten = true;
        continue;
      }
      if (q.type === "MCQ" || q.type === "TRUE_FALSE") {
        if (ans.toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
          autoScore += q.points;
        }
      } else if (q.type === "NUMERICAL") {
        const sn = Number(ans);
        const en = Number(q.correctAnswer);
        if (!isNaN(sn) && !isNaN(en) && Math.abs(sn - en) <= 1e-3) {
          autoScore += q.points;
        }
      } else if (q.type === "MATH_EXPR") {
        if (checkMathExpressionEquivalence(ans, q.correctAnswer)) {
          autoScore += q.points;
        }
      }
    }

    const attempt = await prisma.quizAttempt.create({
      data: {
        quizId: quiz.id,
        studentId: user.id,
        answersJson: JSON.stringify(answers),
        autoScore,
        manualScore: 0,
        totalScore: autoScore,
        maxScore,
        status: hasWritten ? "SUBMITTED" : "GRADED",
        submittedAt: new Date(),
      },
    });

    const teacherIds = await getTeacherIds();
    await createNotifications({
      userIds: teacherIds,
      category: "ASSIGNMENT",
      title: `Quiz completed: ${quiz.title}`,
      body: `${user.name} scored ${autoScore}/${maxScore} (auto-graded${hasWritten ? "; written review pending" : ""}).`,
      linkUrl: "/math-lab?tab=assessments",
    });

    return NextResponse.json({ attempt }, { status: 201 });
  }

  // Teacher manually grading a quiz attempt
  if (body.action === "grade_attempt") {
    if (user.role !== "TEACHER") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const attemptId = String(body.attemptId || "");
    const existing = await prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: { quiz: true },
    });
    if (!existing) return NextResponse.json({ error: "Attempt not found." }, { status: 404 });

    const manualScore = Number(body.manualScore ?? 0);
    const totalScore = Math.min(existing.maxScore, existing.autoScore + manualScore);

    const updated = await prisma.quizAttempt.update({
      where: { id: attemptId },
      data: {
        manualScore,
        totalScore,
        status: "GRADED",
        teacherFeedback: String(body.teacherFeedback || ""),
      },
    });

    await createNotifications({
      userIds: [existing.studentId],
      category: "GRADE",
      title: `Assessment graded: ${existing.quiz.title}`,
      body: `Final score: ${totalScore}/${existing.maxScore}.`,
      linkUrl: "/math-lab?tab=assessments",
    });

    return NextResponse.json({ attempt: updated });
  }

  // Teacher creating a new quiz
  if (user.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden: Teacher access required." }, { status: 403 });
  }

  const title = String(body.title || "").trim();
  const questions = Array.isArray(body.questions) ? body.questions : [];
  if (title.length < 2 || questions.length === 0) {
    return NextResponse.json(
      { error: "Title and at least one question are required." },
      { status: 400 }
    );
  }

  const quiz = await prisma.quiz.create({
    data: {
      title,
      description: String(body.description || ""),
      topic: String(body.topic || "General"),
      classId: body.classId || null,
      studentId: body.studentId || null,
      timeLimitMinutes: body.timeLimitMinutes ? Number(body.timeLimitMinutes) : null,
      randomizeQuestions: Boolean(body.randomizeQuestions),
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      published: true,
      createdById: user.id,
      questions: {
        create: questions.map((q: Record<string, unknown>, idx: number) => ({
          orderIndex: idx,
          type: String(q.type || "MCQ"),
          prompt: String(q.prompt || ""),
          diagramSvg: String(q.diagramSvg || ""),
          optionsJson: JSON.stringify(q.options ?? []),
          correctAnswer: String(q.correctAnswer ?? ""),
          explanation: String(q.explanation ?? ""),
          points: Number(q.points ?? 2),
        })),
      },
    },
    include: { questions: true },
  });

  if (quiz.dueDate) {
    await prisma.calendarEvent.create({
      data: {
        title: `Quiz Due: ${quiz.title}`,
        type: "EXAM",
        startTime: quiz.dueDate,
        endTime: quiz.dueDate,
        classId: quiz.classId,
        studentId: quiz.studentId,
        topic: quiz.topic,
        linkedQuizId: quiz.id,
        createdById: user.id,
      },
    });
  }

  if (quiz.classId) {
    const ids = await getClassStudentIds(quiz.classId);
    await createNotifications({
      userIds: ids,
      category: "ASSIGNMENT",
      title: `New interactive quiz: ${quiz.title}`,
      body: `${quiz.questions.length} questions · ${quiz.topic}`,
      linkUrl: "/math-lab?tab=assessments",
    });
  }

  return NextResponse.json({ quiz }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { error } = await requireTeacher();
  if (error) return error;

  const id = req.nextUrl.searchParams.get("id") || "";
  await prisma.calendarEvent.deleteMany({ where: { linkedQuizId: id } });
  await prisma.quiz.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
