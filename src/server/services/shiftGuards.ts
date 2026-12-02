/**
 * Shared access and eligibility checks for opdrachten. Internal to the services.
 */
import type { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { Shift, ZzpProfile, type IShift, type IZzpProfile } from "@/models";
import type { Actor } from "../actor";
import { audit } from "../audit";
import { now } from "../clock";
import { getConfig } from "../config";
import { forbidden, notFound, ruleError } from "../errors";
import { oid } from "../ids";
import { adminIds, plannerIds } from "../notify";
import { bigGate, hasStarted, isUnavailable } from "../rules";

/** May this actor read this shift at all? */
export function canRead(actor: Actor, s: IShift): boolean {
  if (actor.role === "admin") return true;
  if (actor.role === "planner") return Boolean(actor.institutionId) && String(s.institution) === actor.institutionId;
  const me = actor.zzpProfileId;
  if (!me) return false;
  if (s.placement && String(s.placement.zzp) === me) return true;
  if (s.status === "offered" && s.offer && String(s.offer.zzp) === me) return true;
  if (s.signups.some((x) => String(x.zzp) === me)) return true;
  return s.status === "open";
}

/** Load a shift the actor may read. Shifts the actor may not see behave as "not found" (no existence leak). */
export async function loadShift(actor: Actor, id: string): Promise<IShift> {
  await connectDb();
  const s = await Shift.findById(oid(id)).lean<IShift>();
  if (!s || !canRead(actor, s)) throw notFound();
  if (actor.role === "zzp" && s.status === "open" && !s.placement && !s.signups.some((x) => String(x.zzp) === actor.zzpProfileId)) {
    // An open opdracht is visible to a zzp'er only when it matches their functions.
    const p = await ZzpProfile.findById(oid(actor.zzpProfileId!), { functions: 1 }).lean();
    if (!p || !p.functions.includes(s.function)) throw notFound();
  }
  return s;
}

/** Load a shift the actor may manage (planner of the institution, or admin). */
export async function loadShiftForStaff(actor: Actor, id: string): Promise<IShift> {
  if (actor.role !== "admin" && actor.role !== "planner") throw forbidden();
  return loadShift(actor, id);
}

/** Admins + planners of the institution (recipients for staff-side notifications). */
export async function staffIds(institutionId: Types.ObjectId | string): Promise<string[]> {
  const [a, p] = await Promise.all([adminIds(), plannerIds(institutionId)]);
  return [...a, ...p];
}

/** Short facts about a shift for notification params. */
export function shiftParams(s: Pick<IShift, "date" | "start" | "end" | "departmentName" | "function">, institutionName: string) {
  return { date: s.date, start: s.start, end: s.end, department: s.departmentName, function: s.function, institution: institutionName };
}

export async function loadZzp(id: string | Types.ObjectId): Promise<IZzpProfile> {
  const z = await ZzpProfile.findById(oid(id)).lean<IZzpProfile>();
  if (!z || z.anonymisedAt) throw notFound();
  return z;
}

/** Another active offer/placement of this zzp'er overlapping the slot (exact instants, incl. across midnight). */
export async function findOverlap(zzpId: string | Types.ObjectId, slot: { startsAt: Date; endsAt: Date }, excludeShiftId?: Types.ObjectId | string) {
  const z = oid(zzpId);
  const filter: Record<string, unknown> = {
    $or: [
      { status: "placed", "placement.zzp": z },
      { status: "offered", "offer.zzp": z, "offer.expiresAt": { $gt: now() } },
    ],
    startsAt: { $lt: slot.endsAt },
    endsAt: { $gt: slot.startsAt },
  };
  if (excludeShiftId) filter._id = { $ne: oid(excludeShiftId) };
  return Shift.findOne(filter, { _id: 1, date: 1, start: 1, end: 1 }).lean();
}

export interface EligibilityOptions {
  /** Check the BIG gate (offer, placement, acceptance). */
  big: boolean;
  /** Check that the zzp'er has the function. */
  fn?: boolean;
}

/**
 * D4 checks for putting a zzp'er on a shift: function, not in the past/started, unavailable day,
 * overlap with own placements/offers (incl. across midnight), BIG gate for verpleegkundige.
 * Throws an AppError("rule") with the matching message key.
 */
export async function assertEligible(z: IZzpProfile, s: IShift, opts: EligibilityOptions): Promise<void> {
  if (opts.fn !== false && !z.functions.includes(s.function)) throw ruleError("errors.shift.functionMismatch");
  if (hasStarted(s.date, s.start, now())) throw ruleError("errors.shift.started");
  if (isUnavailable(z.unavailable, s.date)) throw ruleError("errors.shift.unavailable");
  if (opts.big) {
    const problem = bigGate(s.function, z.checks, now(), getConfig().bigCheckMaxMonths);
    if (problem) throw ruleError(problem, { months: getConfig().bigCheckMaxMonths });
  }
  const clash = await findOverlap(z._id, s, s._id);
  if (clash) throw ruleError("errors.shift.overlap", { date: clash.date, start: clash.start, end: clash.end });
}

/** Turn expired offers back into open opdrachten (lazy, called from list functions). */
export async function expireOffers(): Promise<void> {
  const expired = await Shift.find({ status: "offered", "offer.expiresAt": { $lte: now() } }, { _id: 1, offer: 1 }).lean();
  for (const s of expired) {
    const res = await Shift.updateOne({ _id: s._id, status: "offered", "offer.expiresAt": { $lte: now() } }, { $set: { status: "open", offer: null } });
    if (res.modifiedCount) {
      await audit(null, { action: "offer.expired", entity: "shift", entityId: s._id, before: { status: "offered" }, after: { status: "open" } });
    }
  }
}
