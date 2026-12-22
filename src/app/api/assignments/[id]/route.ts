import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireAuth, requireTeacher } from "@/lib/auth";
import { createNotifications, getTeacherIds } from "@/lib/notifications";
import { emitRealtime } from "@/lib/realtime";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.assignment.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Assignment not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const updated = await prisma.assignment.update({
    where: { id },
    data: {
      title: typeof body.title === "string" ? body.title : existing.title,
      description: typeof body.description === "string" ? body.description : existing.description,
      topic: typeof body.topic === "string" ? body.topic : existing.topic,
      dueDate: body.dueDate ? new Date(body.dueDate) : existing.dueDate,
      maxMarks: typeof body.maxMarks === "number" ? body.maxMarks : existing.maxMarks,
      gradingCriteria:
        typeof body.gradingCriteria === "string"
          ? body.gradingCriteria
          : existing.gradingCriteria,
      allowLate: typeof body.allowLate === "boolean" ? body.allowLate : existing.allowLate,
      status: typeof body.status === "string" ? body.status : existing.status,
    },
  });

  // Keep synced calendar deadline updated
  if (body.dueDate || body.title) {
    await prisma.calendarEvent.updateMany({
      where: { linkedAssignmentId: id },
      data: {
        title: `Deadline: ${updated.title}`,
        startTime: updated.dueDate,
        endTime: updated.dueDate,
      },
    });
  }

  return NextResponse.json({ assignment: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const { id } = await context.params;
  await prisma.calendarEvent.deleteMany({ where: { linkedAssignmentId: id } });
  await prisma.assignment.delete({ where: { id } }).catch(() => null);
  await recordAuditLog({
    actorId: user.id,
    action: "ASSIGNMENT_DELETED",
    entityType: "ASSIGNMENT",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}

// POST to /api/assignments/[id] handles student submission/draft OR teacher grading
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  const assignment = await prisma.assignment.findUnique({ where: { id } });
  if (!assignment) return NextResponse.json({ error: "Assignment not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));

  // Teacher grading workflow
  if (body.action === "grade") {
    if (user.role !== "TEACHER") {
      return NextResponse.json({ error: "Forbidden: only teacher may grade." }, { status: 403 });
    }
    const studentId = String(body.studentId || "");
    if (!studentId) return NextResponse.json({ error: "studentId required." }, { status: 400 });

    const nextStatus =
      body.status === "REVISION_REQUESTED"
        ? "REVISION_REQUESTED"
        : body.status === "UNDER_REVIEW"
          ? "UNDER_REVIEW"
          : "GRADED";

    const submission = await prisma.assignmentSubmission.upsert({
      where: { assignmentId_studentId: { assignmentId: id, studentId } },
      update: {
        status: nextStatus,
        grade: typeof body.grade === "number" ? body.grade : null,
        feedback: typeof body.feedback === "string" ? body.feedback : "",
        annotationsJson:
          typeof body.annotationsJson === "string" ? body.annotationsJson : "[]",
        gradedAt: nextStatus === "GRADED" || nextStatus === "REVISION_REQUESTED" ? new Date() : null,
      },
      create: {
        assignmentId: id,
        studentId,
        status: nextStatus,
        grade: typeof body.grade === "number" ? body.grade : null,
        feedback: typeof body.feedback === "string" ? body.feedback : "",
        gradedAt: new Date(),
      },
    });

    await createNotifications({
      userIds: [studentId],
      category: "GRADE",
      title:
        nextStatus === "REVISION_REQUESTED"
          ? `Χρειάζεται διόρθωση: ${assignment.title}`
          : `Βαθμολογήθηκε: ${assignment.title} (${submission.grade ?? "-"}/${assignment.maxMarks})`,
      body: submission.feedback || "Ο καθηγητής σου διόρθωσε την άσκησή σου.",
      linkUrl: `/homework?id=${id}`,
      groupKey: "grades",
    });

    await recordAuditLog({
      actorId: user.id,
      action: "SUBMISSION_GRADED",
      entityType: "SUBMISSION",
      entityId: submission.id,
      details: { assignmentId: id, studentId, grade: submission.grade, status: nextStatus },
    });

    emitRealtime("assignment:updated", { assignmentId: id }, [studentId]);
    return NextResponse.json({ submission });
  }

  // Student draft save or final submission (strictly restricted to assigned student!)
  if (user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students submit assignments." }, { status: 403 });
  }

  const isAssigned =
    assignment.studentId === user.id ||
    (assignment.classId !== null && user.enrolledClassIds.includes(assignment.classId));
  if (!isAssigned) {
    return NextResponse.json({ error: "Forbidden: assignment not assigned to you." }, { status: 403 });
  }

  const isFinalSubmit = body.action === "submit";
  const now = new Date();
  if (isFinalSubmit && !assignment.allowLate && now > assignment.dueDate) {
    const existingSub = await prisma.assignmentSubmission.findUnique({
      where: { assignmentId_studentId: { assignmentId: id, studentId: user.id } },
    });
    if (existingSub?.status !== "REVISION_REQUESTED") {
      return NextResponse.json(
        { error: "Late submissions are disabled for this assignment." },
        { status: 400 }
      );
    }
  }

  const existing = await prisma.assignmentSubmission.findUnique({
    where: { assignmentId_studentId: { assignmentId: id, studentId: user.id } },
  });

  const nextVersion = existing && isFinalSubmit ? existing.version + 1 : existing?.version ?? 1;
  const answerText = String(body.answerText ?? existing?.answerText ?? "");
  const answerLatex = String(body.answerLatex ?? existing?.answerLatex ?? "");

  const submission = await prisma.assignmentSubmission.upsert({
    where: { assignmentId_studentId: { assignmentId: id, studentId: user.id } },
    update: {
      answerText,
      answerLatex,
      status: isFinalSubmit ? "SUBMITTED" : existing?.status === "REVISION_REQUESTED" ? "REVISION_REQUESTED" : "IN_PROGRESS",
      submittedAt: isFinalSubmit ? now : existing?.submittedAt,
      version: nextVersion,
    },
    create: {
      assignmentId: id,
      studentId: user.id,
      answerText,
      answerLatex,
      status: isFinalSubmit ? "SUBMITTED" : "IN_PROGRESS",
      submittedAt: isFinalSubmit ? now : null,
      version: 1,
    },
  });

  // Attach any uploaded solution files
  if (Array.isArray(body.fileIds) && body.fileIds.length > 0) {
    await prisma.storedFile.updateMany({
      where: { id: { in: body.fileIds }, uploaderId: user.id },
      data: { scopeType: "SUBMISSION", scopeId: submission.id },
    });
  }

  if (isFinalSubmit) {
    await prisma.submissionHistory.create({
      data: {
        submissionId: submission.id,
        version: nextVersion,
        answerText,
        answerLatex,
      },
    });

    const teacherIds = await getTeacherIds();
    await createNotifications({
      userIds: teacherIds,
      category: "ASSIGNMENT",
      title: `Υποβολή άσκησης: ${assignment.title}`,
      body: `Ο/Η ${user.name} υπέβαλε την έκδοση ${nextVersion}.`,
      linkUrl: `/homework?id=${id}`,
      groupKey: "submissions",
    });
    emitRealtime("assignment:updated", { assignmentId: id }, teacherIds);
  }

  return NextResponse.json({ submission });
}
