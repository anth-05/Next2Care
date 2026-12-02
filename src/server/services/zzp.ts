/**
 * Zzp profiles, checks and availability.
 * Who may call:
 *  - getZzpProfile, updateZzpProfile: the zzp'er (own profile) or admin.
 *  - updateZzpChecks, listZzps: admin only (check fields are admin-only, B-CHK-1).
 *  - setAvailability: the zzp'er (self). Availability is optional information (B-DBA-4).
 */
import type { FilterQuery } from "mongoose";
import type { BigResult, CareFunction } from "@/lib/constants";
import { connectDb } from "@/lib/db";
import { Shift, User, ZzpProfile, type IZzpProfile } from "@/models";
import { assertRole, assertZzpAccess, requireZzpProfile, type Actor } from "../actor";
import { audit } from "../audit";
import { now } from "../clock";
import { getConfig } from "../config";
import { notFound, ruleError } from "../errors";
import { oid } from "../ids";
import { bigGate, isPastDate, todayInAmsterdam } from "../rules";
import { availabilityInput, parse, zzpChecksInput, zzpProfileInput, type ZzpChecksInput, type ZzpProfileInput } from "../validation";

export interface ZzpChecksDTO {
  bigNumber: string | null;
  bigResult: BigResult | null;
  bigCheckedAt: string | null;
  /** Admin only. */
  bigCheckedBy: string | null;
  vogSeenAt: string | null;
  vogIssueDate: string | null;
  /** Admin only. */
  vogCheckedBy: string | null;
  kvkCheckedAt: string | null;
  wtzaCheckedAt: string | null;
  diplomaCheckedAt: string | null;
  /** BIG valid for verpleegkundige right now (registered and recent). */
  bigValid: boolean;
}

export interface ZzpProfileDTO {
  id: string;
  userId: string | null;
  name: string;
  email: string | null;
  functions: CareFunction[];
  ownRateCents: number | null;
  kvkNumber: string;
  phone: string;
  /** Dates (today and later) marked "niet beschikbaar". */
  unavailable: string[];
  checks: ZzpChecksDTO;
  deletionRequestedAt: string | null;
}

const iso = (d?: Date | null) => (d ? new Date(d).toISOString() : null);

function toDTO(actor: Actor, p: IZzpProfile, email: string | null): ZzpProfileDTO {
  const c = p.checks ?? {};
  const admin = actor.role === "admin";
  const today = todayInAmsterdam(now());
  return {
    id: String(p._id),
    userId: p.user ? String(p.user) : null,
    name: p.name,
    email,
    functions: p.functions,
    ownRateCents: p.ownRateCents ?? null,
    kvkNumber: p.kvkNumber,
    phone: p.phone,
    unavailable: [...p.unavailable].filter((d) => d >= today).sort(),
    checks: {
      bigNumber: c.bigNumber ?? null,
      bigResult: c.bigResult ?? null,
      bigCheckedAt: iso(c.bigCheckedAt),
      bigCheckedBy: admin && c.bigCheckedBy ? String(c.bigCheckedBy) : null,
      vogSeenAt: iso(c.vogSeenAt),
      vogIssueDate: c.vogIssueDate ?? null,
      vogCheckedBy: admin && c.vogCheckedBy ? String(c.vogCheckedBy) : null,
      kvkCheckedAt: iso(c.kvkCheckedAt),
      wtzaCheckedAt: iso(c.wtzaCheckedAt),
      diplomaCheckedAt: iso(c.diplomaCheckedAt),
      bigValid: bigGate("verpleegkundige", c, now(), getConfig().bigCheckMaxMonths) === null,
    },
    deletionRequestedAt: iso(p.deletionRequestedAt),
  };
}

async function load(id: string): Promise<IZzpProfile> {
  await connectDb();
  const p = await ZzpProfile.findById(oid(id)).lean<IZzpProfile>();
  if (!p || p.anonymisedAt) throw notFound();
  return p;
}

async function emailOf(p: IZzpProfile): Promise<string | null> {
  if (!p.user) return null;
  return (await User.findById(p.user, { email: 1 }).lean())?.email ?? null;
}

/** Own profile (omit id) or, for admin, any profile. */
export async function getZzpProfile(actor: Actor, id?: string): Promise<ZzpProfileDTO> {
  const pid = id ?? (actor.role === "zzp" ? requireZzpProfile(actor) : "");
  assertZzpAccess(actor, pid);
  const p = await load(pid);
  return toDTO(actor, p, await emailOf(p));
}

/** Name, functions, own rate ("Mijn uurtarief", B-DBA-6), KvK and phone. */
export async function updateZzpProfile(actor: Actor, id: string, input: ZzpProfileInput): Promise<ZzpProfileDTO> {
  assertZzpAccess(actor, id);
  const data = parse(zzpProfileInput, input);
  const p = await load(id);
  const set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) if (v !== undefined) set[k] = v;
  if (!Object.keys(set).length) return toDTO(actor, p, await emailOf(p));
  const updated = await ZzpProfile.findByIdAndUpdate(p._id, { $set: set }, { new: true }).lean<IZzpProfile>();
  if (set.name && p.user) await User.updateOne({ _id: p.user }, { $set: { name: set.name } });
  const pick = (x: IZzpProfile) => ({ name: x.name, functions: x.functions, ownRateCents: x.ownRateCents ?? null, kvkNumber: x.kvkNumber, phone: x.phone });
  await audit(actor, { action: "zzp.updated", entity: "zzpProfile", entityId: p._id, before: pick(p), after: pick(updated!) });
  return toDTO(actor, updated!, await emailOf(updated!));
}

/**
 * Admin records checks (dates + who, never documents; B-CHK-1..3). Changing BIG or VOG fields
 * stamps the acting admin as checkedBy.
 */
export async function updateZzpChecks(actor: Actor, id: string, input: ZzpChecksInput): Promise<ZzpProfileDTO> {
  assertRole(actor, "admin");
  const data = parse(zzpChecksInput, input);
  const p = await load(id);
  const set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) if (v !== undefined) set[`checks.${k}`] = v === "" ? null : v;
  const given = (k: keyof typeof data) => data[k] !== undefined;
  if (given("bigResult") || given("bigCheckedAt") || given("bigNumber")) set["checks.bigCheckedBy"] = oid(actor.id);
  if (given("vogSeenAt") || given("vogIssueDate")) set["checks.vogCheckedBy"] = oid(actor.id);
  if (data.bigResult && data.bigCheckedAt === undefined) set["checks.bigCheckedAt"] = now();
  const updated = await ZzpProfile.findByIdAndUpdate(p._id, { $set: set }, { new: true }).lean<IZzpProfile>();
  await audit(actor, { action: "zzp.checks_updated", entity: "zzpProfile", entityId: p._id, before: { ...p.checks }, after: { ...updated!.checks } });
  return toDTO(actor, updated!, await emailOf(updated!));
}

/**
 * Toggle "niet beschikbaar" for a date (today or later). A day with an own placement cannot be
 * marked unavailable: cancel the opdracht instead (copy zzp.avail.locked).
 */
export async function setAvailability(actor: Actor, input: { date: string; unavailable: boolean }): Promise<{ unavailable: string[] }> {
  const me = requireZzpProfile(actor);
  const { date, unavailable } = parse(availabilityInput, input);
  if (isPastDate(date, now())) throw ruleError("errors.availability.past");
  const p = await load(me);
  if (unavailable) {
    const busy = await Shift.exists({ status: "placed", "placement.zzp": p._id, date });
    if (busy) throw ruleError("zzp.avail.locked");
  }
  const has = p.unavailable.includes(date);
  if (has !== unavailable) {
    await ZzpProfile.updateOne({ _id: p._id }, unavailable ? { $addToSet: { unavailable: date } } : { $pull: { unavailable: date } });
    await audit(actor, { action: "zzp.availability", entity: "zzpProfile", entityId: p._id, after: { date, unavailable } });
  }
  const fresh = await load(me);
  const today = todayInAmsterdam(now());
  return { unavailable: fresh.unavailable.filter((d) => d >= today).sort() };
}

export interface ZzpListRow {
  id: string;
  userId: string | null;
  name: string;
  email: string | null;
  active: boolean;
  functions: CareFunction[];
  ownRateCents: number | null;
  bigResult: BigResult | null;
  bigCheckedAt: string | null;
  bigValid: boolean;
  /** BIG check expires within 30 days (admin.zzp.checks.expiresSoon). */
  bigExpiresSoon: boolean;
  vogSeenAt: string | null;
  lastPlacementDate: string | null;
  deletionRequestedAt: string | null;
}

/** Admin: all zzp'ers with check status and last placement. */
export async function listZzps(actor: Actor, opts: { q?: string; function?: CareFunction } = {}): Promise<ZzpListRow[]> {
  assertRole(actor, "admin");
  await connectDb();
  const filter: FilterQuery<IZzpProfile> = { anonymisedAt: null };
  if (opts.function) filter.functions = opts.function;
  if (opts.q) filter.name = { $regex: opts.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 60), $options: "i" };
  const profiles = await ZzpProfile.find(filter).sort({ name: 1 }).limit(1000).lean<IZzpProfile[]>();
  const ids = profiles.map((p) => p._id);
  const [users, last] = await Promise.all([
    User.find({ zzpProfile: { $in: ids } }, { zzpProfile: 1, email: 1, active: 1 }).lean(),
    Shift.aggregate<{ _id: unknown; date: string }>([
      { $match: { status: "placed", "placement.zzp": { $in: ids } } },
      { $group: { _id: "$placement.zzp", date: { $max: "$date" } } },
    ]),
  ]);
  const userMap = new Map(users.map((u) => [String(u.zzpProfile), u]));
  const lastMap = new Map(last.map((l) => [String(l._id), l.date]));
  const cfg = getConfig();
  const soon = new Date(now().getTime() + 30 * 86_400_000);
  return profiles.map((p) => {
    const u = userMap.get(String(p._id));
    const valid = bigGate("verpleegkundige", p.checks, now(), cfg.bigCheckMaxMonths) === null;
    return {
      id: String(p._id),
      userId: u ? String(u._id) : null,
      name: p.name,
      email: u?.email ?? null,
      active: Boolean(u?.active),
      functions: p.functions,
      ownRateCents: p.ownRateCents ?? null,
      bigResult: p.checks?.bigResult ?? null,
      bigCheckedAt: iso(p.checks?.bigCheckedAt),
      bigValid: valid,
      bigExpiresSoon: valid && bigGate("verpleegkundige", p.checks, soon, cfg.bigCheckMaxMonths) !== null,
      vogSeenAt: iso(p.checks?.vogSeenAt),
      lastPlacementDate: lastMap.get(String(p._id)) ?? null,
      deletionRequestedAt: iso(p.deletionRequestedAt),
    };
  });
}
