/**
 * Next.js glue for sessions: the `n2c_session` cookie, getCurrentUser() and requireUser().
 * Use in Server Components, Server Actions and Route Handlers. Business logic lives in auth.ts/services.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SESSION_COOKIE, type Role } from "@/lib/constants";
import { isDbConfigured } from "@/lib/db";
import type { Actor } from "./actor";
import { hasAcceptedCurrentTerms, resolveSession, type NewSession } from "./auth";
import { getConfig } from "./config";

/** Cookie options (B-COOK-1): httpOnly, Secure in production, SameSite=Lax, max 30 days. */
export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: getConfig().isProduction,
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}

export async function setSessionCookie(session: NewSession): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function readSessionToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

/** The signed-in user, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<Actor | null> => {
  if (!isDbConfigured()) return null;
  const token = await readSessionToken();
  if (!token) return null;
  const res = await resolveSession(token);
  return res?.actor ?? null;
});

/** Start page for a role. */
export function homeFor(role: Role): string {
  return role === "admin" ? "/beheer" : role === "planner" ? "/planner" : "/zzp";
}

/**
 * Require a signed-in user (optionally with one of the given roles).
 * Not signed in → /login. Wrong role → their own start page. Terms not yet acknowledged → /akkoord.
 */
export async function requireUser(role?: Role | Role[], opts: { allowWithoutTerms?: boolean } = {}): Promise<Actor> {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (!opts.allowWithoutTerms && !(await hasAcceptedCurrentTerms(actor))) redirect("/akkoord");
  if (role) {
    const roles = Array.isArray(role) ? role : [role];
    if (!roles.includes(actor.role)) redirect(homeFor(actor.role));
  }
  return actor;
}
