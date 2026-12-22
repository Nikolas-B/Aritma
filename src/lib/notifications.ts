import { prisma } from "./prisma";
import { emitRealtime } from "./realtime";

export async function createNotifications(params: {
  userIds: string[];
  category:
    | "ASSIGNMENT"
    | "DEADLINE"
    | "LESSON"
    | "ANNOUNCEMENT"
    | "MESSAGE"
    | "GRADE"
    | "RESOURCE"
    | "SYSTEM";
  title: string;
  body: string;
  linkUrl?: string;
  groupKey?: string;
}) {
  const uniqueIds = Array.from(new Set(params.userIds)).filter(Boolean);
  if (uniqueIds.length === 0) return;

  await prisma.notification.createMany({
    data: uniqueIds.map((userId) => ({
      userId,
      category: params.category,
      title: params.title,
      body: params.body,
      linkUrl: params.linkUrl ?? "/",
      groupKey: params.groupKey ?? params.category,
    })),
  });

  emitRealtime(
    "notification:new",
    {
      category: params.category,
      title: params.title,
      body: params.body,
      linkUrl: params.linkUrl ?? "/",
    },
    uniqueIds
  );
}

export async function getClassStudentIds(classId: string): Promise<string[]> {
  const enrollments = await prisma.classEnrollment.findMany({
    where: { classId, student: { status: "ACTIVE" } },
    select: { studentId: true },
  });
  return enrollments.map((e) => e.studentId);
}

export async function getAllActiveStudentIds(): Promise<string[]> {
  const students = await prisma.user.findMany({
    where: { role: "STUDENT", status: "ACTIVE" },
    select: { id: true },
  });
  return students.map((s) => s.id);
}

export async function getTeacherIds(): Promise<string[]> {
  const teachers = await prisma.user.findMany({
    where: { role: "TEACHER", status: "ACTIVE" },
    select: { id: true },
  });
  return teachers.map((t) => t.id);
}
