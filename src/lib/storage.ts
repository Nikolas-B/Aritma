import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { prisma } from "./prisma";
import { AuthUser } from "./auth";

const UPLOAD_ROOT =
  process.env.STORAGE_ROOT || path.join(process.cwd(), "storage", "uploads");
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export async function ensureUploadDir() {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
}

export async function savePrivateFile(params: {
  file: File;
  uploaderId: string;
  scopeType: string;
  scopeId: string;
}) {
  if (params.file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds maximum allowed size of 10 MB.");
  }
  const mimeType = params.file.type || "application/octet-stream";
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error(`Unsupported file type: ${mimeType}`);
  }

  await ensureUploadDir();
  const safeExt = path.extname(params.file.name).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12);
  const storedName = `${Date.now()}-${crypto.randomBytes(12).toString("hex")}${safeExt}`;
  const fullPath = path.join(UPLOAD_ROOT, storedName);

  const arrayBuffer = await params.file.arrayBuffer();
  await fs.writeFile(fullPath, Buffer.from(arrayBuffer));

  const record = await prisma.storedFile.create({
    data: {
      originalName: params.file.name.slice(0, 200),
      storedName,
      mimeType,
      sizeBytes: params.file.size,
      uploaderId: params.uploaderId,
      scopeType: params.scopeType,
      scopeId: params.scopeId,
    },
  });

  return record;
}

export async function saveSeedTextFile(params: {
  originalName: string;
  content: string;
  mimeType: string;
  uploaderId: string;
  scopeType: string;
  scopeId: string;
}) {
  await ensureUploadDir();
  const safeExt = path.extname(params.originalName).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12);
  const storedName = `${Date.now()}-${crypto.randomBytes(10).toString("hex")}${safeExt}`;
  const fullPath = path.join(UPLOAD_ROOT, storedName);
  const buf = Buffer.from(params.content, "utf-8");
  await fs.writeFile(fullPath, buf);

  return prisma.storedFile.create({
    data: {
      originalName: params.originalName,
      storedName,
      mimeType: params.mimeType,
      sizeBytes: buf.length,
      uploaderId: params.uploaderId,
      scopeType: params.scopeType,
      scopeId: params.scopeId,
    },
  });
}

export async function readPrivateFile(storedName: string): Promise<Buffer | null> {
  const safeBase = path.basename(storedName);
  const fullPath = path.join(UPLOAD_ROOT, safeBase);
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function canUserAccessFile(user: AuthUser, fileId: string): Promise<boolean> {
  if (user.role === "TEACHER") return true;

  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return false;
  if (file.uploaderId === user.id) return true;

  switch (file.scopeType) {
    case "SUBMISSION": {
      const sub = await prisma.assignmentSubmission.findUnique({
        where: { id: file.scopeId },
        select: { studentId: true },
      });
      return sub?.studentId === user.id;
    }
    case "ASSIGNMENT": {
      const assignment = await prisma.assignment.findUnique({
        where: { id: file.scopeId },
        select: { classId: true, studentId: true },
      });
      if (!assignment) return false;
      return (
        assignment.studentId === user.id ||
        (assignment.classId !== null && user.enrolledClassIds.includes(assignment.classId))
      );
    }
    case "RESOURCE": {
      const res = await prisma.resource.findFirst({
        where: { OR: [{ fileId: file.id }, { id: file.scopeId }] },
        select: { isPublicToAllStudents: true, classId: true, studentId: true },
      });
      if (!res) return false;
      return (
        res.isPublicToAllStudents ||
        res.studentId === user.id ||
        (res.classId !== null && user.enrolledClassIds.includes(res.classId))
      );
    }
    case "ANNOUNCEMENT": {
      const ann = await prisma.announcement.findUnique({
        where: { id: file.scopeId },
        select: { targetType: true, targetClassId: true, targetStudentId: true },
      });
      if (!ann) return false;
      return (
        ann.targetType === "ALL" ||
        ann.targetStudentId === user.id ||
        (ann.targetClassId !== null && user.enrolledClassIds.includes(ann.targetClassId))
      );
    }
    case "MESSAGE": {
      const membership = await prisma.conversationParticipant.findFirst({
        where: { conversationId: file.scopeId, userId: user.id },
      });
      return Boolean(membership);
    }
    case "LESSON": {
      const ev = await prisma.calendarEvent.findUnique({
        where: { id: file.scopeId },
        select: { classId: true, studentId: true },
      });
      if (!ev) return false;
      return (
        ev.studentId === user.id ||
        (ev.classId !== null && user.enrolledClassIds.includes(ev.classId))
      );
    }
    default:
      return false;
  }
}
