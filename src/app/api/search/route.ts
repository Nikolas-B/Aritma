import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const isTeacher = user.role === "TEACHER";
  const classIds = user.enrolledClassIds;

  const [assignments, lessons, resources, announcements, students] = await Promise.all([
    prisma.assignment.findMany({
      where: {
        OR: [{ title: { contains: q } }, { topic: { contains: q } }],
        ...(isTeacher
          ? {}
          : {
              status: "PUBLISHED",
              AND: [{ OR: [{ studentId: user.id }, { classId: { in: classIds } }] }],
            }),
      },
      take: 5,
      select: { id: true, title: true, topic: true, dueDate: true },
    }),
    prisma.calendarEvent.findMany({
      where: {
        OR: [{ title: { contains: q } }, { topic: { contains: q } }],
        ...(isTeacher
          ? {}
          : { AND: [{ OR: [{ studentId: user.id }, { classId: { in: classIds } }] }] }),
      },
      take: 5,
      select: { id: true, title: true, topic: true, startTime: true, type: true },
    }),
    prisma.resource.findMany({
      where: {
        OR: [{ title: { contains: q } }, { topic: { contains: q } }, { tags: { contains: q } }],
        ...(isTeacher
          ? {}
          : {
              AND: [
                {
                  OR: [
                    { isPublicToAllStudents: true },
                    { studentId: user.id },
                    { classId: { in: classIds } },
                  ],
                },
              ],
            }),
      },
      take: 5,
      select: { id: true, title: true, topic: true, resourceType: true },
    }),
    prisma.announcement.findMany({
      where: {
        archived: false,
        OR: [{ title: { contains: q } }, { content: { contains: q } }],
        ...(isTeacher
          ? {}
          : {
              AND: [
                {
                  OR: [
                    { targetType: "ALL" },
                    { targetStudentId: user.id },
                    { targetClassId: { in: classIds } },
                  ],
                },
              ],
            }),
      },
      take: 4,
      select: { id: true, title: true, publishAt: true },
    }),
    isTeacher
      ? prisma.user.findMany({
          where: {
            role: "STUDENT",
            OR: [{ name: { contains: q } }, { email: { contains: q } }],
          },
          take: 5,
          select: { id: true, name: true, email: true, educationalLevel: true },
        })
      : Promise.resolve([]),
  ]);

  const results = [
    ...assignments.map((a) => ({
      type: "Άσκηση",
      id: a.id,
      title: a.title,
      subtitle: a.topic,
      href: `/homework?id=${a.id}`,
    })),
    ...lessons.map((l) => ({
      type: "Μάθημα",
      id: l.id,
      title: l.title,
      subtitle: l.topic || "Μάθημα",
      href: `/lessons?id=${l.id}`,
    })),
    ...resources.map((r) => ({
      type: "Υλικό",
      id: r.id,
      title: r.title,
      subtitle: r.topic || "Βιβλιοθήκη",
      href: `/resources?id=${r.id}`,
    })),
    ...announcements.map((a) => ({
      type: "Ανακοίνωση",
      id: a.id,
      title: a.title,
      subtitle: "Ανακοίνωση",
      href: `/announcements`,
    })),
    ...students.map((s) => ({
      type: "Μαθητής",
      id: s.id,
      title: s.name,
      subtitle: s.educationalLevel || s.email,
      href: `/students?id=${s.id}`,
    })),
  ];

  return NextResponse.json({ results });
}
