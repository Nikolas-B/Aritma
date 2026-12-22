import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const isLocked = process.env.SITE_LOCKED === "true";
  if (!isLocked) {
    return NextResponse.next();
  }

  const { pathname } = req.nextUrl;

  // Allow Coming Soon page & static assets only
  if (
    pathname === "/coming-soon" ||
    pathname.startsWith("/_next") ||
    pathname === "/icon.svg" ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest"
  ) {
    return NextResponse.next();
  }

  // Block all API routes while site is closed
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Το aritma. βρίσκεται σε προετοιμασία και δεν είναι ακόμα διαθέσιμο." },
      { status: 503 }
    );
  }

  const url = req.nextUrl.clone();
  url.pathname = "/coming-soon";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
