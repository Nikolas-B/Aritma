import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { canUserAccessFile, readPrivateFile } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  const allowed = await canUserAccessFile(user, id);
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden or file not found." }, { status: 403 });
  }

  const record = await prisma.storedFile.findUnique({ where: { id } });
  if (!record) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const data = await readPrivateFile(record.storedName);
  if (!data) {
    return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
  }

  const download = req.nextUrl.searchParams.get("download") === "1";
  const disposition = download ? "attachment" : "inline";

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": record.mimeType,
      "Content-Disposition": `${disposition}; filename="${encodeURIComponent(record.originalName)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
