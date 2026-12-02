/**
 * Sign-ups, "plaatsing bevestigen", offers ("aanbieden") and unplacing. The zzp'er always takes the
 * last step (D1, B-DBA-1/2): a placement only exists after their own sign-up or their acceptance of an offer.
 * Who may call:
 *  - signUp / withdrawSignup / acceptOffer / declineOffer / cancelOwnPlacement: zzp (self).
 *  - confirmPlacement / declineSignup / offerShift / withdrawOffer / unplace / listOfferCandidates: admin.
 * All actions are idempotent: repeating one that already happened returns the current state.
 */
import type { Types } from "mongoose";
import { CANCEL_REASONS_BY_ROLE, type CancelReason } from "@/lib/constants";
import { connectDb } from "@/lib/db";
import { Institution, Shift, User, ZzpProfile, type IShift, type IZzpProfile } from "@/models";
import { assertRole, requireZzpProfile, type Actor } from "../actor";
import { audit } from "../audit";
import { now } from "../clock";
import { getConfig } from "../config";
import { AppError, ruleError } from "../errors";
import { oid } from "../ids";
import { adminIds, matchingZzpUserIds, notifyUsers, zzpUserIds } from "../notify";
import { bigGate, hasStarted, isUnavailable } from "../rules";
import { cancelInput, declineInput, parse, z, zId, zOptCents } from "../validation";
import { currentTermsVersion, readSettings } from "./settings";
import { assertEligible, findOverlap, loadShift, loadZzp, shiftParams, staffIds } from "./shiftGuards";
import { rateNotesFor, type RateNotes } from "./shifts";
import { toShiftDTO, type ShiftDTO } from "./shiftView";

const signUpInput = z.object({ rateCents: zOptCents });
const offerInput = z.object({
  zzpProfileId: zId,
  rateCents: zOptCents,
  validHours: z.coerce.number().int().min(1).max(14 * 24).optional(),
});

async function institutionName(id: Types.ObjectId): Promise<string> {
  return (await Institution.findById(id, { name: 1 }).lean())?.name ?? "";
}

async function fresh(id: Types.ObjectId): Promise<IShift> {
  return (await Shift.findById(id).lean<IShift>())!;
}

function assertBookable(s: IShift): void {
  if (s.status === "cancelled") throw ruleError("errors.shift.cancelled");
  if (s.status !== "open") throw ruleError("error.alreadyTaken");
}

async function assertHasActiveLogin(z: IZzpProfile): Promise<void> {
  const u = z.user ? await User.findById(z.user, { active: 1 }).lean() : null;
  if (!u || !u.active) throw ruleError("errors.zzp.inactive");
}

/* ------------------------------------------------------------------ */
/* Zzp: sign up / withdraw                                             */
/* ------------------------------------------------------------------ */

/**
 * Sign up for an open opdracht ("Aanmelden"), optionally with an own rate (defaults to the profile rate,
 * then the opdracht rate). Blocked on unavailable days and on overlap with own placements/offers.
 */
export async function signUp(actor: Actor, shiftId: string, input: { rateCents?: number | null } = {}): Promise<ShiftDTO> {
  const me = requireZzpProfile(actor);
  const data = parse(signUpInput, input);
  const s = await loadShift(actor, shiftId);
  const existing = s.signups.find((x) => String(x.zzp) === me);
  if (existing?.status === "pending") return toShiftDTO(actor, s);
  if (existing?.status === "declined") throw ruleError("errors.signup.declined");
  assertBookable(s);
  const zp = await loadZzp(me);
  await assertEligible(zp, s, { big: false });
  const rateCents = data.rateCents ?? zp.ownRateCents ?? s.rateCents ?? null;
  const t = now();

  let res;
  if (existing) {
    res = await Shift.updateOne(
      { _id: s._id, status: "open" },
      { $set: { "signups.$[me].status": "pending", "signups.$[me].rateCents": rateCents, "signups.$[me].at": t, "signups.$[me].decidedAt": null, "signups.$[me].decidedBy": null } },
      { arrayFilters: [{ "me.zzp": zp._id, "me.status": "withdrawn" }] },
    );
  } else {
    res = await Shift.updateOne(
      { _id: s._id, status: "open", "signups.zzp": { $ne: zp._id } },
      { $push: { signups: { zzp: zp._id, status: "pending", rateCents, at: t } } },
    );
  }
  const after = await fresh(s._id);
  if (!res.modifiedCount) {
    if (after.signups.some((x) => String(x.zzp) === me && x.status === "pending")) return toShiftDTO(actor, after);
    assertBookable(after);
    throw new AppError("conflict", "error.conflict");
  }
  await audit(actor, { action: "signup.created", entity: "shift", entityId: s._id, after: { zzp: me, rateCents } });
  await notifyUsers(actor, await staffIds(s.institution), "signup", shiftParams(s, await institutionName(s.institution)), s._id);
  return toShiftDTO(actor, after);
}

/** Withdraw an own pending sign-up ("Afmelden"). No penalty (B-DBA-1). */
export async function withdrawSignup(actor: Actor, shiftId: string): Promise<ShiftDTO> {
  const me = requireZzpProfile(actor);
  const s = await loadShift(actor, shiftId);
  const mine = s.signups.find((x) => String(x.zzp) === me);
  if (!mine || mine.status !== "pending") return toShiftDTO(actor, s);
  const res = await Shift.updateOne(
    { _id: s._id },
    { $set: { "signups.$[me].status": "withdrawn", "signups.$[me].decidedAt": now() } },
    { arrayFilters: [{ "me.zzp": oid(me), "me.status": "pending" }] },
  );
  if (res.modifiedCount) {
    await audit(actor, { action: "signup.withdrawn", entity: "shift", entityId: s._id, before: { status: "pending" }, after: { status: "withdrawn" } });
    await notifyUsers(actor, await staffIds(s.institution), "signupWithdrawn", shiftParams(s, await institutionName(s.institution)), s._id);
  }
  return toShiftDTO(actor, await fresh(s._id));
}

/* ------------------------------------------------------------------ */
/* Admin: plaatsing bevestigen / niet plaatsen                         */
/* ------------------------------------------------------------------ */

/**
 * "Plaatsing bevestigen" for a pending sign-up (B-DBA-3). Checks BIG gate, unavailability and overlap.
 * Other pending sign-ups become "declined" (reason "filled") and are notified.
 */
export async function confirmPlacement(actor: Actor, shiftId: string, zzpProfileId: string): Promise<{ shift: ShiftDTO } & RateNotes> {
  assertRole(actor, "admin");
  const zId_ = oid(zzpProfileId);
  const s = await loadShift(actor, shiftId);
  if (s.status === "placed" && s.placement && String(s.placement.zzp) === String(zId_)) {
    return { shift: await toShiftDTO(actor, s), ...rateNotesFor(actor, s.placement.agreedRateCents) };
  }
  if (s.status === "offered") throw ruleError("errors.shift.offerPending");
  assertBookable(s);
  const signup = s.signups.find((x) => String(x.zzp) === String(zId_));
  if (!signup || signup.status !== "pending") throw ruleError("errors.signup.notPending");
  const zp = await loadZzp(zId_);
  await assertHasActiveLogin(zp);
  await assertEligible(zp, s, { big: true });

  const t = now();
  const agreedRateCents = signup.rateCents ?? s.rateCents ?? null;
  const termsVersion = await currentTermsVersion();
  const others = s.signups.filter((x) => x.status === "pending" && String(x.zzp) !== String(zId_)).map((x) => x.zzp);
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: "open", signups: { $elemMatch: { zzp: zId_, status: "pending" } } },
    {
      $set: {
        status: "placed",
        placement: { zzp: zId_, agreedRateCents, confirmedBy: oid(actor.id), at: t, via: "signup", termsVersion },
        "signups.$[me].status": "confirmed",
        "signups.$[me].decidedAt": t,
        "signups.$[me].decidedBy": oid(actor.id),
        "signups.$[other].status": "declined",
        "signups.$[other].decidedAt": t,
        "signups.$[other].decidedBy": oid(actor.id),
      },
    },
    { new: true, arrayFilters: [{ "me.zzp": zId_ }, { "other.zzp": { $ne: zId_ }, "other.status": "pending" }] },
  ).lean<IShift>();
  if (!updated) throw new AppError("conflict", "error.conflict");

  await audit(actor, {
    action: "placement.confirmed",
    entity: "shift",
    entityId: s._id,
    before: { status: s.status, placement: null },
    after: { status: "placed", placement: { zzp: String(zId_), agreedRateCents, via: "signup", termsVersion } },
  });
  const params = shiftParams(s, await institutionName(s.institution));
  await notifyUsers(actor, await zzpUserIds([zId_]), "placed", params, s._id);
  await notifyUsers(actor, await staffIds(s.institution), "placedPlanner", params, s._id);
  await notifyUsers(actor, await zzpUserIds(others), "notPlaced", { ...params, reason: "filled" }, s._id);
  return { shift: await toShiftDTO(actor, updated), ...rateNotesFor(actor, agreedRateCents) };
}

/** "Niet plaatsen" for a pending sign-up, with a fixed reason the zzp'er sees. */
export async function declineSignup(actor: Actor, shiftId: string, zzpProfileId: string, input: { reasonCode: string }): Promise<ShiftDTO> {
  assertRole(actor, "admin");
  const { reasonCode } = parse(declineInput, input);
  const zId_ = oid(zzpProfileId);
  const s = await loadShift(actor, shiftId);
  const signup = s.signups.find((x) => String(x.zzp) === String(zId_));
  if (!signup) throw ruleError("errors.signup.notPending");
  if (signup.status === "declined") return toShiftDTO(actor, s);
  if (signup.status !== "pending") throw ruleError("errors.signup.notPending");
  const t = now();
  const res = await Shift.updateOne(
    { _id: s._id },
    { $set: { "signups.$[me].status": "declined", "signups.$[me].decidedAt": t, "signups.$[me].decidedBy": oid(actor.id) } },
    { arrayFilters: [{ "me.zzp": zId_, "me.status": "pending" }] },
  );
  if (res.modifiedCount) {
    await audit(actor, { action: "signup.declined", entity: "shift", entityId: s._id, before: { zzp: String(zId_), status: "pending" }, after: { zzp: String(zId_), status: "declined", reasonCode } });
    await notifyUsers(actor, await zzpUserIds([zId_]), "notPlaced", { ...shiftParams(s, await institutionName(s.institution)), reason: reasonCode }, s._id);
  }
  return toShiftDTO(actor, await fresh(s._id));
}

/* ------------------------------------------------------------------ */
/* Admin: aanbieden; zzp: accept / decline                             */
/* ------------------------------------------------------------------ */

/**
 * "Aanbieden aan [zzp'er]" (D1, B-DBA-2): the opdracht is reserved for this zzp'er until they accept,
 * decline, or the offer expires (OFFER_TTL_HOURS, or validHours). Same checks as a placement.
 */
export async function offerShift(
  actor: Actor,
  shiftId: string,
  input: { zzpProfileId: string; rateCents?: number | null; validHours?: number },
): Promise<{ shift: ShiftDTO } & RateNotes> {
  assertRole(actor, "admin");
  const data = parse(offerInput, input);
  const s = await loadShift(actor, shiftId);
  const zId_ = oid(data.zzpProfileId);
  if (s.status === "offered" && s.offer && String(s.offer.zzp) === String(zId_) && s.offer.expiresAt > now()) {
    return { shift: await toShiftDTO(actor, s), ...rateNotesFor(actor, s.offer.rateCents) };
  }
  if (s.status === "offered") throw ruleError("errors.shift.offerPending");
  assertBookable(s);
  const zp = await loadZzp(zId_);
  await assertHasActiveLogin(zp);
  await assertEligible(zp, s, { big: true });

  const t = now();
  const hours = data.validHours ?? getConfig().offerTtlHours;
  const expiresAt = new Date(Math.min(t.getTime() + hours * 3_600_000, s.startsAt.getTime()));
  const rateCents = data.rateCents ?? zp.ownRateCents ?? s.rateCents ?? null;
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: "open" },
    { $set: { status: "offered", offer: { zzp: zId_, rateCents, at: t, expiresAt, by: oid(actor.id) } } },
    { new: true },
  ).lean<IShift>();
  if (!updated) throw new AppError("conflict", "error.conflict");
  await audit(actor, { action: "offer.created", entity: "shift", entityId: s._id, before: { status: "open" }, after: { status: "offered", offer: { zzp: String(zId_), rateCents, expiresAt } } });
  await notifyUsers(actor, await zzpUserIds([zId_]), "offer", shiftParams(s, await institutionName(s.institution)), s._id);
  return { shift: await toShiftDTO(actor, updated), ...rateNotesFor(actor, rateCents) };
}

/** Admin withdraws an open offer; the opdracht is open again. */
export async function withdrawOffer(actor: Actor, shiftId: string): Promise<ShiftDTO> {
  assertRole(actor, "admin");
  const s = await loadShift(actor, shiftId);
  if (s.status !== "offered" || !s.offer) return toShiftDTO(actor, s);
  const updated = await Shift.findOneAndUpdate({ _id: s._id, status: "offered" }, { $set: { status: "open", offer: null } }, { new: true }).lean<IShift>();
  if (updated) {
    await audit(actor, { action: "offer.withdrawn", entity: "shift", entityId: s._id, before: { status: "offered", offerZzp: String(s.offer.zzp) }, after: { status: "open" } });
    await notifyUsers(actor, await zzpUserIds([s.offer.zzp]), "offerWithdrawn", shiftParams(s, await institutionName(s.institution)), s._id);
  }
  return toShiftDTO(actor, updated ?? (await fresh(s._id)));
}

/** The zzp'er accepts an offer made to them. This is the step that makes the placement (B-DBA-2). */
export async function acceptOffer(actor: Actor, shiftId: string): Promise<ShiftDTO> {
  const me = requireZzpProfile(actor);
  const s = await loadShift(actor, shiftId);
  if (s.status === "placed" && s.placement && String(s.placement.zzp) === me) return toShiftDTO(actor, s);
  if (s.status !== "offered" || !s.offer || String(s.offer.zzp) !== me) throw ruleError("zzp.offer.expired");
  const t = now();
  if (s.offer.expiresAt.getTime() <= t.getTime()) {
    await Shift.updateOne({ _id: s._id, status: "offered" }, { $set: { status: "open", offer: null } });
    throw ruleError("zzp.offer.expired");
  }
  const zp = await loadZzp(me);
  await assertEligible(zp, s, { big: true });
  const termsVersion = await currentTermsVersion();
  const others = s.signups.filter((x) => x.status === "pending" && String(x.zzp) !== me).map((x) => x.zzp);
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: "offered", "offer.zzp": zp._id, "offer.expiresAt": { $gt: t } },
    {
      $set: {
        status: "placed",
        offer: null,
        placement: { zzp: zp._id, agreedRateCents: s.offer.rateCents ?? null, confirmedBy: s.offer.by, at: t, via: "offer", termsVersion },
        "signups.$[me].status": "confirmed",
        "signups.$[me].decidedAt": t,
        "signups.$[other].status": "declined",
        "signups.$[other].decidedAt": t,
      },
    },
    { new: true, arrayFilters: [{ "me.zzp": zp._id }, { "other.zzp": { $ne: zp._id }, "other.status": "pending" }] },
  ).lean<IShift>();
  if (!updated) throw new AppError("conflict", "error.conflict");
  await audit(actor, {
    action: "offer.accepted",
    entity: "shift",
    entityId: s._id,
    before: { status: "offered" },
    after: { status: "placed", placement: { zzp: me, agreedRateCents: s.offer.rateCents ?? null, via: "offer", termsVersion } },
  });
  const params = shiftParams(s, await institutionName(s.institution));
  await notifyUsers(actor, await staffIds(s.institution), "offerAccepted", params, s._id);
  await notifyUsers(actor, await zzpUserIds(others), "notPlaced", { ...params, reason: "filled" }, s._id);
  return toShiftDTO(actor, updated);
}

/** The zzp'er declines an offer. No penalty, no score (B-DBA-1). */
export async function declineOffer(actor: Actor, shiftId: string): Promise<ShiftDTO> {
  const me = requireZzpProfile(actor);
  const s = await loadShift(actor, shiftId);
  if (s.status !== "offered" || !s.offer || String(s.offer.zzp) !== me) return toShiftDTO(actor, s);
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: "offered", "offer.zzp": oid(me) },
    { $set: { status: "open", offer: null } },
    { new: true },
  ).lean<IShift>();
  if (updated) {
    await audit(actor, { action: "offer.declined", entity: "shift", entityId: s._id, before: { status: "offered" }, after: { status: "open" } });
    await notifyUsers(actor, await adminIds(), "offerDeclined", shiftParams(s, await institutionName(s.institution)), s._id);
  }
  return toShiftDTO(actor, updated ?? (await fresh(s._id)));
}

/* ------------------------------------------------------------------ */
/* Unplace (admin) and cancel own placement (zzp)                      */
/* ------------------------------------------------------------------ */

async function reopen(actor: Actor, s: IShift, action: string, extra: Record<string, unknown>): Promise<IShift | null> {
  const zzp = s.placement!.zzp;
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: "placed", "placement.zzp": zzp, hours: null },
    { $set: { status: "open", placement: null, "signups.$[me].status": "withdrawn", "signups.$[me].decidedAt": now() } },
    { new: true, arrayFilters: [{ "me.zzp": zzp }] },
  ).lean<IShift>();
  if (updated) {
    await audit(actor, { action, entity: "shift", entityId: s._id, before: { status: "placed", placementZzp: String(zzp) }, after: { status: "open", ...extra } });
  }
  return updated;
}

/** Admin takes a placement back (before hours); the opdracht is open again and matching zzp'ers are told. */
export async function unplace(actor: Actor, shiftId: string): Promise<ShiftDTO> {
  assertRole(actor, "admin");
  const s = await loadShift(actor, shiftId);
  if (s.status !== "placed" || !s.placement) return toShiftDTO(actor, s);
  if (s.hours) throw ruleError("form.opdracht.error.locked");
  const updated = await reopen(actor, s, "placement.removed", {});
  if (!updated) throw new AppError("conflict", "error.conflict");
  const params = shiftParams(s, await institutionName(s.institution));
  await notifyUsers(actor, await zzpUserIds([s.placement.zzp]), "unplaced", params, s._id);
  await notifyUsers(actor, await staffIds(s.institution), "changed", params, s._id);
  if (!hasStarted(s.date, s.start, now())) {
    await notifyUsers(actor, await matchingZzpUserIds(s.function, s.date, [String(s.placement.zzp)]), "newOpdracht", params, s._id);
  }
  return toShiftDTO(actor, updated);
}

/**
 * The zzp'er cancels their own placement (B-DBA-9) with a fixed reason, before hours are submitted.
 * The app imposes no sanction; `late` (inside freeCancelHours) is recorded for the contract terms only.
 */
export async function cancelOwnPlacement(actor: Actor, shiftId: string, input: { reasonCode: string }): Promise<ShiftDTO & { late: boolean }> {
  const me = requireZzpProfile(actor);
  const { reasonCode } = parse(cancelInput, input);
  if (!CANCEL_REASONS_BY_ROLE.zzp.includes(reasonCode as CancelReason)) {
    throw new AppError("validation", "cancel.reason.error", { fields: { reasonCode: "cancel.reason.error" } });
  }
  const s = await loadShift(actor, shiftId);
  if (s.status !== "placed" || !s.placement || String(s.placement.zzp) !== me) throw ruleError("errors.shift.notYours");
  if (s.hours) throw ruleError("cancel.blocked.hours");
  const late = s.startsAt.getTime() - now().getTime() < (await readSettings()).freeCancelHours * 3_600_000;
  const updated = await reopen(actor, s, "placement.cancelled_by_zzp", { reasonCode, late });
  if (!updated) throw new AppError("conflict", "error.conflict");
  const params = shiftParams(s, await institutionName(s.institution));
  await notifyUsers(actor, await staffIds(s.institution), "cancelled", { ...params, reason: reasonCode }, s._id);
  if (!hasStarted(s.date, s.start, now())) {
    await notifyUsers(actor, await matchingZzpUserIds(s.function, s.date, [me]), "newOpdracht", params, s._id);
  }
  return { ...(await toShiftDTO(actor, updated)), late };
}

/* ------------------------------------------------------------------ */
/* Admin: who can this opdracht be offered to?                         */
/* ------------------------------------------------------------------ */

export interface OfferCandidate {
  zzpProfileId: string;
  name: string;
  functions: string[];
  ownRateCents: number | null;
  /** null = can be offered; otherwise the reason (copy: admin.detail.offer.disabled.<reason>). */
  blockedReason: "function" | "unavailable" | "overlap" | "big" | "inactive" | null;
}

/** Admin: zzp'ers for the offer search on the opdracht detail, with the reason when not possible. */
export async function listOfferCandidates(actor: Actor, shiftId: string, opts: { q?: string } = {}): Promise<OfferCandidate[]> {
  assertRole(actor, "admin");
  const s = await loadShift(actor, shiftId);
  await connectDb();
  const filter: Record<string, unknown> = { anonymisedAt: null, user: { $ne: null } };
  if (opts.q) filter.name = { $regex: opts.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 40), $options: "i" };
  const profiles = await ZzpProfile.find(filter).sort({ name: 1 }).limit(100).lean<IZzpProfile[]>();
  const users = await User.find({ zzpProfile: { $in: profiles.map((p) => p._id) } }, { zzpProfile: 1, active: 1 }).lean();
  const active = new Set(users.filter((u) => u.active).map((u) => String(u.zzpProfile)));
  const out: OfferCandidate[] = [];
  for (const p of profiles) {
    let blockedReason: OfferCandidate["blockedReason"] = null;
    if (!active.has(String(p._id))) blockedReason = "inactive";
    else if (!p.functions.includes(s.function)) blockedReason = "function";
    else if (isUnavailable(p.unavailable, s.date)) blockedReason = "unavailable";
    else if (bigGate(s.function, p.checks, now(), getConfig().bigCheckMaxMonths)) blockedReason = "big";
    else if (await findOverlap(p._id, s, s._id)) blockedReason = "overlap";
    out.push({ zzpProfileId: String(p._id), name: p.name, functions: p.functions, ownRateCents: p.ownRateCents ?? null, blockedReason });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Admin: what blocks "Plaatsing bevestigen" for pending sign-ups?     */
/* ------------------------------------------------------------------ */

export type SignupBlocker = "function" | "unavailable" | "overlap" | "big" | "inactive" | "started";

/**
 * Admin: for each given opdracht, the reason a pending sign-up cannot be confirmed right now
 * (same checks as confirmPlacement), or null when it can. Used by the sign-up review (ui-spec 3.5)
 * to disable "Plaatsing bevestigen" with the reason in text. Shape: { [shiftId]: { [zzpProfileId]: reason | null } }.
 */
export async function listSignupBlockers(actor: Actor, shiftIds: string[]): Promise<Record<string, Record<string, SignupBlocker | null>>> {
  assertRole(actor, "admin");
  const ids = parse(z.array(zId).max(500), shiftIds);
  await connectDb();
  const shifts = await Shift.find({ _id: { $in: ids.map((i) => oid(i)) } }).lean<IShift[]>();
  const zzpIds = [...new Set(shifts.flatMap((s) => s.signups.filter((x) => x.status === "pending").map((x) => String(x.zzp))))];
  const [profiles, users] = await Promise.all([
    ZzpProfile.find({ _id: { $in: zzpIds } }).lean<IZzpProfile[]>(),
    User.find({ zzpProfile: { $in: zzpIds } }, { zzpProfile: 1, active: 1 }).lean(),
  ]);
  const byId = new Map(profiles.map((p) => [String(p._id), p]));
  const active = new Set(users.filter((u) => u.active).map((u) => String(u.zzpProfile)));
  const t = now();
  const out: Record<string, Record<string, SignupBlocker | null>> = {};
  for (const s of shifts) {
    const row: Record<string, SignupBlocker | null> = {};
    for (const x of s.signups.filter((y) => y.status === "pending")) {
      const id = String(x.zzp);
      const p = byId.get(id);
      let reason: SignupBlocker | null = null;
      if (!p || p.anonymisedAt || !active.has(id)) reason = "inactive";
      else if (!p.functions.includes(s.function)) reason = "function";
      else if (hasStarted(s.date, s.start, t)) reason = "started";
      else if (isUnavailable(p.unavailable, s.date)) reason = "unavailable";
      else if (bigGate(s.function, p.checks, t, getConfig().bigCheckMaxMonths)) reason = "big";
      else if (await findOverlap(p._id, s, s._id)) reason = "overlap";
      row[id] = reason;
    }
    out[String(s._id)] = row;
  }
  return out;
}
