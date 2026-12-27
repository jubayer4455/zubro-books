import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const accept = (req.headers.get("accept") || "").toLowerCase();
  if (accept.includes("text/markdown")) {
    const mdUrl = req.nextUrl.clone();
    mdUrl.pathname = "/api/markdown";
    mdUrl.searchParams.set("path", pathname);
    const res = NextResponse.rewrite(mdUrl);
    res.headers.set("Vary", "Accept");
    return res;
  }

  const res = NextResponse.next();
  res.headers.set("Vary", "Accept");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
