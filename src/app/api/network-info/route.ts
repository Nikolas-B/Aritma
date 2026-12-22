import os from "os";
import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireAuth } from "@/lib/auth";

function getLocalLanIp(): string {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "localhost";
}

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const boardId = req.nextUrl.searchParams.get("boardId") || "";
  const hostHeader = req.headers.get("host") || "localhost:3000";
  const port = hostHeader.includes(":") ? hostHeader.split(":")[1] : "3000";
  const lanIp = getLocalLanIp();
  const baseUrl = `http://${lanIp}:${port}`;
  const ipadUrl = boardId
    ? `${baseUrl}/math-lab?board=${encodeURIComponent(boardId)}&ipad=1`
    : `${baseUrl}/math-lab?ipad=1`;

  const qrSvg = await QRCode.toString(ipadUrl, {
    type: "svg",
    margin: 1,
    color: {
      dark: "#1A1814",
      light: "#FFF1E6",
    },
  });

  return NextResponse.json({
    lanIp,
    port,
    baseUrl,
    ipadUrl,
    qrSvg,
  });
}
