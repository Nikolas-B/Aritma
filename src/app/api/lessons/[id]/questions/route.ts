import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTeacher } from "@/lib/auth";
import { createNotifications, getTeacherIds } from "@/lib/notifications";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  const sourceId = id.split("__r")[0];
  const lesson = await prisma.calendarEvent.findUnique({ where: { id: sourceId } });
  if (!lesson) return NextResponse.json({ error: "Lesson not found." }, { status: 404 });

  if (
    user.role === "STUDENT" &&
    lesson.studentId !== user.id &&
    (!lesson.classId || !user.enrolledClassIds.includes(lesson.classId))
  ) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const content = String(body.content || "").trim();
  if (content.length < 2) {
    return NextResponse.json({ error: "Question cannot be empty." }, { status: 400 });
  }

  const q = await prisma.lessonQuestion.create({
    data: {
      eventId: sourceId,
      authorId: user.id,
      content,
    },
    include: { author: { select: { id: true, name: true, role: true } } },
  });

  if (user.role === "STUDENT") {
    const teacherIds = await getTeacherIds();
    await createNotifications({
      userIds: teacherIds,
      category: "LESSON",
      title: `Question on ${lesson.title}`,
      body: `${user.name}: ${content.slice(0, 120)}`,
      linkUrl: `/lessons?id=${sourceId}`,
    });
  }

  return NextResponse.json({ question: q }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const questionId = String(body.questionId || "");
  const answer = String(body.answer || "").trim();
  if (!questionId || !answer) {
    return NextResponse.json({ error: "Question ID and answer required." }, { status: 400 });
  }

  const updated = await prisma.lessonQuestion.update({
    where: { id: questionId },
    data: { answer, answeredAt: new Date() },
    include: { event: { select: { id: true, title: true } } },
  });

  await createNotifications({
    userIds: [updated.authorId],
    category: "LESSON",
    title: `Teacher answered your question`,
    body: `${updated.event.title}: ${answer.slice(0, 120)}`,
    linkUrl: `/lessons?id=${updated.event.id}`,
  });

  return NextResponse.json({ question: updated });
}
