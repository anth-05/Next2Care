import type { Locale, Role } from "@/lib/constants";
import type { IUser } from "@/models";
import { forbidden } from "./errors";

/**
 * The signed-in user as seen by the services. Every service function takes an Actor first
 * and checks role + ownership itself (B-SEC-2). Build it only via actorFromUser (from a verified session).
 */
export interface Actor {
  id: string;
  role: Role;
  name: string;
  email: string;
  /** Planner: the institution they plan for. */
  institutionId: string | null;
  /** Zzp: their profile. */
  zzpProfileId: string | null;
  lang: Locale;
  termsAcceptedVersion: string | null;
}

export function actorFromUser(u: Pick<IUser, "_id" | "role" | "name" | "email" | "institution" | "zzpProfile" | "lang" | "termsAcceptedVersion">): Actor {
  return {
    id: String(u._id),
    role: u.role,
    name: u.name,
    email: u.email,
    institutionId: u.institution ? String(u.institution) : null,
    zzpProfileId: u.zzpProfile ? String(u.zzpProfile) : null,
    lang: u.lang ?? "nl",
    termsAcceptedVersion: u.termsAcceptedVersion ?? null,
  };
}

export function assertRole(actor: Actor, ...roles: Role[]): void {
  if (!roles.includes(actor.role)) throw forbidden();
}

/** Planner of this institution, or admin. */
export function assertInstitutionAccess(actor: Actor, institutionId: string): void {
  if (actor.role === "admin") return;
  if (actor.role === "planner" && actor.institutionId && actor.institutionId === String(institutionId)) return;
  throw forbidden();
}

/** The zzp'er themself, or admin. */
export function assertZzpAccess(actor: Actor, zzpProfileId: string): void {
  if (actor.role === "admin") return;
  if (actor.role === "zzp" && actor.zzpProfileId && actor.zzpProfileId === String(zzpProfileId)) return;
  throw forbidden();
}

export function requireZzpProfile(actor: Actor): string {
  if (actor.role !== "zzp" || !actor.zzpProfileId) throw forbidden();
  return actor.zzpProfileId;
}

export function requirePlannerInstitution(actor: Actor): string {
  if (actor.role !== "planner" || !actor.institutionId) throw forbidden();
  return actor.institutionId;
}
