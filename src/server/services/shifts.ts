/**
 * Opdrachten: create, edit, cancel, read and list. Sign-ups, offers and hours live in their own modules.
 * Who may call:
 *  - createShifts / updateShift / cancelShift: planner (own institution) or admin.
 *  - getShift: anyone who may see the opdracht (see shiftGuards.canRead).
 *  - listPlannerWeek: planner (own institution) or admin (any institution).
 *  - listOpenForZzp / listMyOpdrachten: zzp (self).
 *  - listShiftsAdmin: admin.
 */
import type { FilterQuery, Types } from "mongoose";
import { CANCEL_REASONS_BY_ROLE } from "@/lib/constants";
import { connectDb } from "@/lib/db";
import { Institution, Shift, ZzpProfile, type IInstitution, type IShift } from "@/models";
import { assertInstitutionAccess, assertRole, requireZzpProfile, type Actor } from "../actor";
import { audit } from "../audit";
import { now } from "../clock";
import { getConfig } from "../config";
import { AppError, notFound, ruleError } from "../errors";
import { oid } from "../ids";
import { matchingZzpUserIds, notifyUsers, zzpUserIds } from "../notify";
import { bigGate, hasStarted, isPastDate, isUnavailable, rateWarning, shiftInstants, timeProblem, todayInAmsterdam, weekDates } from "../rules";
import {
  cancelInput,
  parse,
  shiftEditInput,
  shiftInput,
  shiftListFilter,
  type ShiftEditInput,
  type ShiftInput,
  type ShiftListFilter,
} from "../validation";
import { expireOffers, findOverlap, loadShift, loadShiftForStaff, shiftParams, staffIds } from "./shiftGuards";
import { toShiftDTO, toShiftDTOs, type ShiftDTO } from "./shiftView";

/** Rate notes returned to the form (B-DBA-7, D7). Never blocking. */
export interface RateNotes {
  /** Admin: full legal warning (form.opdracht.rateWarning). */
  rateWarning: boolean;
  /** Planner: neutral note (form.opdracht.rateNote, "Next2Care bekijkt dit tarief met je"). */
  rateNote: boolean;
  thresholdCents: number;
}

export function rateNotesFor(actor: Actor, rateCents: number | null | undefined): RateNotes {
  const thresholdCents = getConfig().presumptionRateThresholdCents;
  const low = rateWarning(rateCents, thresholdCents);
  return { rateWarning: actor.role === "admin" && low, rateNote: actor.role === "planner" && low, thresholdCents };
}

function assertTimes(start: string, end: string, breakMin: number): void {
  const p = timeProblem(start, end, breakMin);
  if (p) {
    const params = "params" in p ? p.params : undefined;
    throw new AppError("validation", p.key, { params, fields: { [p.key === "form.opdracht.error.break" || p.key === "errors.time.breakInvalid" ? "breakMin" : "end"]: p.key } });
  }
}

function assertNotPast(date: string): void {
  if (isPastDate(date, now())) throw new AppError("validation", "form.opdracht.error.past", { fields: { date: "form.opdracht.error.past" } });
}

async function loadInstitutionForWrite(actor: Actor, institutionId: string): Promise<IInstitution> {
  assertInstitutionAccess(actor, institutionId);
  const inst = await Institution.findById(oid(institutionId)).lean<IInstitution>();
  if (!inst || !inst.active) throw notFound();
  return inst;
}

function activeDepartment(inst: IInstitution, departmentId: string) {
  const dept = inst.departments.find((d) => String(d._id) === departmentId && d.active);
  if (!dept) throw new AppError("validation", "form.opdracht.error.department", { fields: { departmentId: "form.opdracht.error.department" } });
  return dept;
}

function assertMaxRate(inst: IInstitution, rateCents: number | null | undefined): void {
  if (typeof rateCents === "number" && typeof inst.maxRateCents === "number" && rateCents > inst.maxRateCents) {
    throw new AppError("validation", "errors.rate.aboveMax", { fields: { rateCents: "errors.rate.aboveMax" } });
  }
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

/**
 * Create 1-10 identical opdrachten. Planner: own institution only. Admin: any.
 * Notifies Next2Care/planners and matching zzp'ers (once per batch; "urgent" type when urgent).
 */
export async function createShifts(actor: Actor, input: ShiftInput): Promise<{ shifts: ShiftDTO[] } & RateNotes> {
  assertRole(actor, "admin", "planner");
  const data = parse(shiftInput, input);
  await connectDb();
  const inst = await loadInstitutionForWrite(actor, data.institutionId);
  const dept = activeDepartment(inst, data.departmentId);
  assertNotPast(data.date);
  assertTimes(data.start, data.end, data.breakMin);
  assertMaxRate(inst, data.rateCents);

  const { startsAt, endsAt } = shiftInstants(data.date, data.start, data.end);
  const base = {
    institution: inst._id,
    department: dept._id,
    departmentName: dept.name,
    date: data.date,
    start: data.start,
    end: data.end,
    breakMin: data.breakMin,
    startsAt,
    endsAt,
    function: data.function,
    rateCents: data.rateCents ?? null,
    urgent: data.urgent,
    notes: data.notes,
    status: "open" as const,
    signups: [],
    createdBy: oid(actor.id),
  };
  const docs = await Shift.insertMany(Array.from({ length: data.count }, () => ({ ...base })));
  for (const d of docs) {
    await audit(actor, { action: "shift.created", entity: "shift", entityId: d._id, after: { ...base, createdBy: undefined } });
  }
  const first = docs[0];
  const params = { ...shiftParams(base, inst.name), count: data.count };
  const type = data.urgent ? "urgent" : "newOpdracht";
  await notifyUsers(actor, await staffIds(inst._id), type, params, first._id);
  await notifyUsers(actor, await matchingZzpUserIds(data.function, data.date), type, params, first._id);

  const created = await Shift.find({ _id: { $in: docs.map((d) => d._id) } }).lean<IShift[]>();
  return { shifts: await toShiftDTOs(actor, created), ...rateNotesFor(actor, data.rateCents) };
}

/* ------------------------------------------------------------------ */
/* Edit                                                                */
/* ------------------------------------------------------------------ */

/**
 * Edit an opdracht that has no hours yet and is not cancelled. Function cannot change once
 * there are sign-ups, an offer or a placement. Time changes re-check overlap/unavailability for the placed/offered zzp'er.
 */
export async function updateShift(actor: Actor, id: string, input: ShiftEditInput): Promise<{ shift: ShiftDTO } & RateNotes> {
  const data = parse(shiftEditInput, input);
  const s = await loadShiftForStaff(actor, id);
  if (s.status === "cancelled") throw ruleError("errors.shift.cancelled");
  if (s.hours) throw ruleError("form.opdracht.error.locked");
  const inst = await loadInstitutionForWrite(actor, String(s.institution));

  const next = {
    date: data.date ?? s.date,
    start: data.start ?? s.start,
    end: data.end ?? s.end,
    breakMin: data.breakMin ?? s.breakMin,
    function: data.function ?? s.function,
    rateCents: data.rateCents === undefined ? (s.rateCents ?? null) : data.rateCents,
    urgent: data.urgent ?? s.urgent,
    notes: data.notes ?? s.notes,
    department: s.department as Types.ObjectId,
    departmentName: s.departmentName,
  };
  if (data.departmentId && data.departmentId !== String(s.department)) {
    const dept = activeDepartment(inst, data.departmentId);
    next.department = dept._id;
    next.departmentName = dept.name;
  }
  if (data.date && data.date !== s.date) assertNotPast(next.date);
  if (hasStarted(s.date, s.start, now())) throw ruleError("errors.shift.started");
  assertTimes(next.start, next.end, next.breakMin);
  assertMaxRate(inst, next.rateCents);
  const hasPeople = s.signups.some((x) => x.status === "pending") || s.status !== "open";
  if (next.function !== s.function && hasPeople) throw ruleError("errors.shift.functionLocked");

  const instants = shiftInstants(next.date, next.start, next.end);
  const timeChanged = next.date !== s.date || next.start !== s.start || next.end !== s.end;
  const person = s.status === "placed" ? s.placement?.zzp : s.status === "offered" ? s.offer?.zzp : null;
  if (person && timeChanged) {
    const z = await ZzpProfile.findById(person, { unavailable: 1 }).lean();
    if (z && isUnavailable(z.unavailable, next.date)) throw ruleError("errors.shift.personUnavailable");
    const clash = await findOverlap(person, instants, s._id);
    if (clash) throw ruleError("errors.shift.personOverlap", { date: clash.date, start: clash.start, end: clash.end });
  }

  const set = { ...next, ...instants };
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: s.status, hours: null, updatedAt: s.updatedAt },
    { $set: set },
    { new: true },
  ).lean<IShift>();
  if (!updated) throw new AppError("conflict", "error.conflict");

  const pick = (o: Record<string, unknown>) => ({ date: o.date, start: o.start, end: o.end, breakMin: o.breakMin, function: o.function, rateCents: o.rateCents, urgent: o.urgent, notes: o.notes, departmentName: o.departmentName });
  await audit(actor, { action: "shift.updated", entity: "shift", entityId: s._id, before: pick(s as unknown as Record<string, unknown>), after: pick(set) });

  const zzps = [s.placement?.zzp, s.status === "offered" ? s.offer?.zzp : null, ...s.signups.filter((x) => x.status === "pending").map((x) => x.zzp)];
  const recipients = [...(await staffIds(s.institution)), ...(await zzpUserIds(zzps))];
  await notifyUsers(actor, recipients, "changed", shiftParams(updated, inst.name), s._id);
  return { shift: await toShiftDTO(actor, updated), ...rateNotesFor(actor, next.rateCents) };
}

/* ------------------------------------------------------------------ */
/* Cancel (planner / admin)                                            */
/* ------------------------------------------------------------------ */

/**
 * Cancel an opdracht with a fixed reason (B-SEC-10). Only before hours are submitted (D4).
 * Idempotent: cancelling a cancelled opdracht returns it unchanged.
 */
export async function cancelShift(actor: Actor, id: string, input: { reasonCode: string }): Promise<ShiftDTO> {
  const { reasonCode } = parse(cancelInput, input);
  const s = await loadShiftForStaff(actor, id);
  if (s.status === "cancelled") return toShiftDTO(actor, s);
  if (!CANCEL_REASONS_BY_ROLE[actor.role].includes(reasonCode)) {
    throw new AppError("validation", "cancel.reason.error", { fields: { reasonCode: "cancel.reason.error" } });
  }
  if (s.hours) throw ruleError("cancel.blocked.hours");
  const t = now();
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: { $ne: "cancelled" }, hours: null },
    { $set: { status: "cancelled", offer: null, cancel: { by: oid(actor.id), reasonCode, at: t } } },
    { new: true },
  ).lean<IShift>();
  if (!updated) {
    const fresh = await Shift.findById(s._id).lean<IShift>();
    if (fresh?.status === "cancelled") return toShiftDTO(actor, fresh);
    throw ruleError("cancel.blocked.hours");
  }
  await audit(actor, { action: "shift.cancelled", entity: "shift", entityId: s._id, before: { status: s.status }, after: { status: "cancelled", reasonCode } });
  const inst = await Institution.findById(s.institution, { name: 1 }).lean();
  const zzps = [s.placement?.zzp, s.status === "offered" ? s.offer?.zzp : null, ...s.signups.filter((x) => x.status === "pending").map((x) => x.zzp)];
  const recipients = [...(await staffIds(s.institution)), ...(await zzpUserIds(zzps))];
  await notifyUsers(actor, recipients, "cancelled", { ...shiftParams(s, inst?.name ?? ""), reason: reasonCode }, s._id);
  return toShiftDTO(actor, updated);
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getShift(actor: Actor, id: string): Promise<ShiftDTO> {
  const s = await loadShift(actor, id);
  return toShiftDTO(actor, s);
}

/** Week view for planners (own institution) and admins (pass institutionId). Monday-Sunday of `weekOf`. */
export async function listPlannerWeek(
  actor: Actor,
  opts: { weekOf?: string; institutionId?: string; departmentId?: string } = {},
): Promise<{ weekStart: string; days: string[]; shifts: ShiftDTO[] }> {
  assertRole(actor, "admin", "planner");
  const institutionId = actor.role === "planner" ? actor.institutionId! : opts.institutionId;
  if (!institutionId) throw new AppError("validation", "errors.validation", { fields: { institutionId: "errors.field.required" } });
  assertInstitutionAccess(actor, institutionId);
  await connectDb();
  await expireOffers();
  const days = weekDates(opts.weekOf && /^\d{4}-\d{2}-\d{2}$/.test(opts.weekOf) ? opts.weekOf : todayInAmsterdam(now()));
  const filter: FilterQuery<IShift> = { institution: oid(institutionId), date: { $gte: days[0], $lte: days[6] } };
  if (opts.departmentId) filter.department = oid(opts.departmentId);
  const shifts = await Shift.find(filter).sort({ date: 1, start: 1, departmentName: 1 }).lean<IShift[]>();
  return { weekStart: days[0], days, shifts: await toShiftDTOs(actor, shifts) };
}

/** Planner: opdrachten of the own institution in a date range (e.g. for the hours page). */
export async function listInstitutionShifts(
  actor: Actor,
  opts: { from: string; to: string; institutionId?: string; hoursStatus?: "submitted" | "approved" | "returned" },
): Promise<ShiftDTO[]> {
  assertRole(actor, "admin", "planner");
  const institutionId = actor.role === "planner" ? actor.institutionId! : opts.institutionId;
  if (!institutionId) throw new AppError("validation", "errors.validation", { fields: { institutionId: "errors.field.required" } });
  assertInstitutionAccess(actor, institutionId);
  await connectDb();
  const filter: FilterQuery<IShift> = { institution: oid(institutionId), date: { $gte: opts.from, $lte: opts.to } };
  if (opts.hoursStatus) filter["hours.status"] = opts.hoursStatus;
  const shifts = await Shift.find(filter).sort({ date: 1, start: 1 }).limit(500).lean<IShift[]>();
  return toShiftDTOs(actor, shifts);
}

/**
 * Open opdrachten for a zzp'er: status open, a function they have, not started, not on an unavailable day
 * (returned with `blockedReason` so the UI can show it muted), not overlapping their own placements/offers,
 * not already declined for them.
 */
export async function listOpenForZzp(
  actor: Actor,
  opts: { from?: string; to?: string; institutionId?: string; urgentOnly?: boolean } = {},
): Promise<(ShiftDTO & { blockedReason: "unavailable" | "overlap" | "big" | null })[]> {
  const me = requireZzpProfile(actor);
  await connectDb();
  await expireOffers();
  const z = await ZzpProfile.findById(oid(me)).lean();
  if (!z) throw notFound();
  const today = todayInAmsterdam(now());
  const filter: FilterQuery<IShift> = {
    status: "open",
    function: { $in: z.functions },
    date: { $gte: opts.from && opts.from > today ? opts.from : today, ...(opts.to ? { $lte: opts.to } : {}) },
    startsAt: { $gt: now() },
    $nor: [{ signups: { $elemMatch: { zzp: z._id, status: "declined" } } }],
  };
  if (opts.institutionId) filter.institution = oid(opts.institutionId);
  if (opts.urgentOnly) filter.urgent = true;
  const shifts = await Shift.find(filter).sort({ date: 1, start: 1 }).limit(300).lean<IShift[]>();

  const mine = await Shift.find(
    { $or: [{ status: "placed", "placement.zzp": z._id }, { status: "offered", "offer.zzp": z._id }], endsAt: { $gt: now() } },
    { startsAt: 1, endsAt: 1 },
  ).lean();
  const dtos = await toShiftDTOs(actor, shifts);
  return dtos.map((d, i) => {
    const s = shifts[i];
    const overlap = mine.some((m) => m.startsAt < s.endsAt && s.startsAt < m.endsAt);
    const big = bigGate(s.function, z.checks, now(), getConfig().bigCheckMaxMonths) !== null;
    const blockedReason = isUnavailable(z.unavailable, s.date) ? "unavailable" : overlap ? "overlap" : big ? "big" : null;
    return { ...d, blockedReason };
  });
}

/**
 * The zzp'er's own opdrachten: placements, open offers to them and their pending sign-ups.
 * scope "upcoming" (default): not yet ended or hours still open; "past": ended; "all".
 */
export async function listMyOpdrachten(actor: Actor, opts: { scope?: "upcoming" | "past" | "all" } = {}): Promise<ShiftDTO[]> {
  const me = oid(requireZzpProfile(actor));
  await connectDb();
  await expireOffers();
  const filter: FilterQuery<IShift> = {
    $or: [
      { "placement.zzp": me },
      { status: "offered", "offer.zzp": me },
      { status: { $in: ["open", "offered"] }, signups: { $elemMatch: { zzp: me, status: "pending" } } },
    ],
  };
  const scope = opts.scope ?? "upcoming";
  if (scope === "upcoming") {
    filter.$and = [{ $or: [{ endsAt: { $gt: now() } }, { status: "placed", "hours.status": { $ne: "approved" } }] }];
  } else if (scope === "past") {
    filter.endsAt = { $lte: now() };
  }
  const shifts = await Shift.find(filter).sort({ startsAt: scope === "past" ? -1 : 1 }).limit(300).lean<IShift[]>();
  return toShiftDTOs(actor, shifts);
}

/** Admin: all opdrachten with filters and paging. */
export async function listShiftsAdmin(actor: Actor, input: ShiftListFilter = {}): Promise<{ items: ShiftDTO[]; total: number; page: number; pageSize: number }> {
  assertRole(actor, "admin");
  const f = parse(shiftListFilter, input);
  await connectDb();
  await expireOffers();
  const filter: FilterQuery<IShift> = {};
  if (f.institutionId) filter.institution = oid(f.institutionId);
  if (f.status) filter.status = f.status;
  if (f.function) filter.function = f.function;
  if (f.from || f.to) filter.date = { ...(f.from ? { $gte: f.from } : {}), ...(f.to ? { $lte: f.to } : {}) };
  if (f.zzpProfileId) {
    const z = oid(f.zzpProfileId);
    filter.$or = [{ "placement.zzp": z }, { "offer.zzp": z }, { "signups.zzp": z }];
  }
  if (f.displayStatus === "aangemeld") filter.signups = { $elemMatch: { status: "pending" } };
  if (f.displayStatus === "urenIngediend") filter["hours.status"] = "submitted";
  const [total, shifts] = await Promise.all([
    Shift.countDocuments(filter),
    Shift.find(filter).sort({ date: 1, start: 1 }).skip((f.page - 1) * f.pageSize).limit(f.pageSize).lean<IShift[]>(),
  ]);
  return { items: await toShiftDTOs(actor, shifts), total, page: f.page, pageSize: f.pageSize };
}
