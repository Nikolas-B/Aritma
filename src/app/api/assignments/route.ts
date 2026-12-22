import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog, requireAuth, requireTeacher } from "@/lib/auth";
import { createNotifications, getClassStudentIds } from "@/lib/notifications";
import { emitRealtime } from "@/lib/realtime";

const createAssignmentSchema = z.object({
  title: z.string().min(2).max(180),
  description: z.string().min(2),
  topic: z.string().optional(),
  targetType: z.enum(["CLASS", "STUDENT"]),
  classId: z.string().nullable().optional(),
  studentId: z.string().nullable().optional(),
  lessonId: z.string().nullable().optional(),
  availableFrom: z.string().optional(),
  dueDate: z.string(),
  maxMarks: z.number().min(1).max(1000).optional(),
  gradingCriteria: z.string().optional(),
  allowLate: z.boolean().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isTeacher = user.role === "TEACHER";
  const now = new Date();

  const assignments = await prisma.assignment.findMany({
    where: isTeacher
      ? {}
      : {
          status: "PUBLISHED",
          availableFrom: { lte: now },
          OR: [{ studentId: user.id }, { classId: { in: user.enrolledClassIds } }],
        },
    include: {
      classGroup: {
        select: {
          id: true,
          name: true,
          color: true,
          enrollments: {
            include: { student: { select: { id: true, name: true, avatarColor: true } } },
          },
        },
      },
      student: { select: { id: true, name: true, avatarColor: true } },
      lesson: { select: { id: true, title: true, startTime: true } },
      submissions: isTeacher
        ? {
            include: {
              student: { select: { id: true, name: true, email: true, avatarColor: true } },
              history: { orderBy: { version: "desc" } },
            },
          }
        : {
            where: { studentId: user.id },
            include: { history: { orderBy: { version: "desc" } } },
          },
    },
    orderBy: { dueDate: "desc" },
  });

  const assignmentIds = assignments.map((a) => a.id);
  const submissionIds = assignments.flatMap((a) => a.submissions.map((s) => s.id));

  const [assignmentFiles, submissionFiles] = await Promise.all([
    prisma.storedFile.findMany({
      where: { scopeType: "ASSIGNMENT", scopeId: { in: assignmentIds } },
    }),
    prisma.storedFile.findMany({
      where: { scopeType: "SUBMISSION", scopeId: { in: submissionIds } },
    }),
  ]);

  const enriched = assignments.map((a) => ({
    ...a,
    files: assignmentFiles.filter((f) => f.scopeId === a.id),
    submissions: a.submissions.map((s) => ({
      ...s,
      files: submissionFiles.filter((f) => f.scopeId === s.id),
    })),
  }));

  return NextResponse.json({ assignments: enriched });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireTeacher();
  if (error) return error;

  const body = await req.json().catch(() => null);

  // Duplicate existing assignment shortcut
  if (body?.duplicateFromId) {
    const orig = await prisma.assignment.findUnique({
      where: { id: String(body.duplicateFromId) },
    });
    if (!orig) return NextResponse.json({ error: "Original assignment not found." }, { status: 404 });
    const nextDue = new Date(Date.now() + 7 * 86400_000);
    const copy = await prisma.assignment.create({
      data: {
        title: `${orig.title} (Copy)`,
        description: orig.description,
        topic: orig.topic,
        targetType: orig.targetType,
        classId: orig.classId,
        studentId: orig.studentId,
        dueDate: nextDue,
        maxMarks: orig.maxMarks,
        gradingCriteria: orig.gradingCriteria,
        allowLate: orig.allowLate,
        status: "DRAFT",
        createdById: user.id,
      },
    });
    return NextResponse.json({ assignment: copy }, { status: 201 });
  }

  const parsed = createAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid assignment data." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const dueDate = new Date(d.dueDate);

  const created = await prisma.assignment.create({
    data: {
      title: d.title,
      description: d.description,
      topic: d.topic || "General",
      targetType: d.targetType,
      classId: d.targetType === "CLASS" ? d.classId || null : null,
      studentId: d.targetType === "STUDENT" ? d.studentId || null : null,
      lessonId: d.lessonId || null,
      availableFrom: d.availableFrom ? new Date(d.availableFrom) : new Date(),
      dueDate,
      maxMarks: d.maxMarks ?? 20,
      gradingCriteria: d.gradingCriteria ?? "",
      allowLate: d.allowLate ?? true,
      status: d.status ?? "PUBLISHED",
      createdById: user.id,
    },
  });

  // Attach any pre-uploaded files
  if (Array.isArray(body?.fileIds) && body.fileIds.length > 0) {
    await prisma.storedFile.updateMany({
      where: { id: { in: body.fileIds }, uploaderId: user.id },
      data: { scopeType: "ASSIGNMENT", scopeId: created.id },
    });
  }

  // Automatically synchronize deadline to calendar
  if (created.status === "PUBLISHED") {
    await prisma.calendarEvent.create({
      data: {
        title: `Deadline: ${created.title}`,
        type: "HOMEWORK_DEADLINE",
        startTime: dueDate,
        endTime: dueDate,
        classId: created.classId,
        studentId: created.studentId,
        topic: created.topic,
        description: `Homework submission deadline (${created.maxMarks} marks).`,
        linkedAssignmentId: created.id,
        createdById: user.id,
      },
    });

    const recipientIds: string[] = [];
    if (created.studentId) recipientIds.push(created.studentId);
    if (created.classId) recipientIds.push(...(await getClassStudentIds(created.classId)));

    if (recipientIds.length > 0) {
      await createNotifications({
        userIds: recipientIds,
        category: "ASSIGNMENT",
        title: `Νέα άσκηση: ${created.title}`,
        body: `Προθεσμία ${dueDate.toLocaleDateString("el-GR", { dateStyle: "medium" })} · ${created.maxMarks} μονάδες`,
        linkUrl: `/homework?id=${created.id}`,
        groupKey: "assignments",
      });
      emitRealtime("assignment:updated", { assignmentId: created.id }, recipientIds);
    }
  }

  await recordAuditLog({
    actorId: user.id,
    action: "ASSIGNMENT_CREATED",
    entityType: "ASSIGNMENT",
    entityId: created.id,
    details: { title: created.title },
  });

  return NextResponse.json({ assignment: created }, { status: 201 });
}
