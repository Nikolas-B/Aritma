import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { savePrivateFile } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  const scopeType = String(formData.get("scopeType") || "RESOURCE");
  const scopeId = String(formData.get("scopeId") || "pending");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  const allowedScopes = [
    "RESOURCE",
    "ASSIGNMENT",
    "SUBMISSION",
    "ANNOUNCEMENT",
    "MESSAGE",
    "LESSON",
    "NOTEBOOK",
  ];
  if (!allowedScopes.includes(scopeType)) {
    return NextResponse.json({ error: "Invalid file scope." }, { status: 400 });
  }

  if (
    user.role !== "TEACHER" &&
    !["SUBMISSION", "MESSAGE", "NOTEBOOK"].includes(scopeType)
  ) {
    return NextResponse.json({ error: "Forbidden file scope for student." }, { status: 403 });
  }

  try {
    const saved = await savePrivateFile({
      file,
      uploaderId: user.id,
      scopeType,
      scopeId,
    });
    return NextResponse.json({ file: saved }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
