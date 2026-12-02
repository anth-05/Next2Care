import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "n2c_session";
const DAYS = Number(process.env.SESSION_DAYS || 30);

/**
 * Sliding session cookie (D2): when the session cookie is present, re-issue it with a fresh
 * 30-day expiry. The server-side session (sessions collection) slides in resolveSession and is the
 * source of truth: a revoked session stays invalid whatever the cookie says.
 */
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token && req.method === "GET" && req.headers.get("sec-fetch-dest") === "document") {
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: DAYS * 24 * 3600,
    });
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/|api/health|favicon.ico|robots.txt).*)"],
};
