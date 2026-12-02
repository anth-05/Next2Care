/**
 * Urenverantwoording (B-DBA-8): the zzp'er submits hours for invoicing; the planner (or Next2Care) gives
 * "Akkoord" or returns them with a note. Next2Care marks invoiced/paid and exports the month as CSV.
 * Who may call:
 *  - submitHours, listMyHours: zzp (own placement).
 *  - approveHours, returnHours: planner (own institution) or admin.
 *  - markInvoiced, markPaid, listHoursAdmin, exportHoursCsv: admin.
 */
import type { FilterQuery } from "mongoose";
import { connectDb } from "@/lib/db";
import { Institution, Shift, ZzpProfile, type IShift } from "@/models";
import { assertRole, requireZzpProfile, type Actor } from "../actor";
import { audit } from "../audit";
import { now } from "../clock";
import { AppError, ruleError } from "../errors";
import { oid } from "../ids";
import { notifyUsers, zzpUserIds } from "../notify";
import { buildCsv, HOURS_CSV_HEADER_NL, hasStarted, hoursCsvRow, monthRange, timeProblem, todayInAmsterdam } from "../rules";
import { hoursInput, parse, returnHoursInput, z, zId, zMonth, type HoursInput } from "../validation";
import { loadShift, loadShiftForStaff, shiftParams, staffIds } from "./shiftGuards";
import { toShiftDTO, toShiftDTOs, type ShiftDTO } from "./shiftView";

const HOURS_ERROR: Record<string, string> = {
  "form.opdracht.error.same": "form.hours.error.same",
  "form.opdracht.error.tooLong": "form.hours.error.tooLong",
  "form.opdracht.error.break": "form.hours.error.break",
};

async function instName(s: IShift): Promise<string> {
  return (await Institution.findById(s.institution, { name: 1 }).lean())?.name ?? "";
}

/** Submit (or resubmit after return) hours for an own placement, from the start time on. */
export async function submitHours(actor: Actor, shiftId: string, input: HoursInput): Promise<ShiftDTO> {
  const me = requireZzpProfile(actor);
  const h = parse(hoursInput, input);
  const s = await loadShift(actor, shiftId);
  if (s.status === "cancelled") throw ruleError("form.hours.error.cancelled");
  if (s.status !== "placed" || !s.placement || String(s.placement.zzp) !== me) throw ruleError("errors.shift.notYours");
  if (!hasStarted(s.date, s.start, now())) throw ruleError("form.hours.error.future");
  const p = timeProblem(h.start, h.end, h.breakMin);
  if (p) {
    const key = HOURS_ERROR[p.key] ?? p.key;
    throw new AppError("validation", key, { fields: { [p.key === "form.opdracht.error.break" ? "breakMin" : "end"]: key } });
  }
  const cur = s.hours;
  if (cur && cur.status === "approved") throw ruleError("errors.hours.locked");
  if (cur && cur.status === "submitted" && cur.start === h.start && cur.end === h.end && cur.breakMin === h.breakMin) {
    return toShiftDTO(actor, s); // double submit
  }
  const t = now();
  const hours = { start: h.start, end: h.end, breakMin: h.breakMin, submittedAt: t, status: "submitted" as const, returnNote: null, decidedBy: null, decidedAt: null, invoicedAt: null, paidAt: null };
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, status: "placed", "placement.zzp": oid(me), $or: [{ hours: null }, { "hours.status": { $in: ["submitted", "returned"] } }] },
    { $set: { hours } },
    { new: true },
  ).lean<IShift>();
  if (!updated) throw new AppError("conflict", "error.conflict");
  await audit(actor, {
    action: cur ? "hours.resubmitted" : "hours.submitted",
    entity: "shift",
    entityId: s._id,
    before: cur ? { start: cur.start, end: cur.end, breakMin: cur.breakMin, status: cur.status } : null,
    after: { start: h.start, end: h.end, breakMin: h.breakMin, status: "submitted" },
    fiscal: true,
  });
  await notifyUsers(actor, await staffIds(s.institution), "hoursSubmitted", shiftParams(s, await instName(s)), s._id);
  return toShiftDTO(actor, updated);
}

/** "Akkoord" on submitted hours. Idempotent. */
export async function approveHours(actor: Actor, shiftId: string): Promise<ShiftDTO> {
  const s = await loadShiftForStaff(actor, shiftId);
  if (s.hours?.status === "approved") return toShiftDTO(actor, s);
  if (!s.hours || s.hours.status !== "submitted") throw ruleError("errors.hours.notSubmitted");
  const t = now();
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, "hours.status": "submitted" },
    { $set: { "hours.status": "approved", "hours.decidedBy": oid(actor.id), "hours.decidedAt": t, "hours.returnNote": null } },
    { new: true },
  ).lean<IShift>();
  if (!updated) throw new AppError("conflict", "error.conflict");
  await audit(actor, { action: "hours.approved", entity: "shift", entityId: s._id, before: { status: "submitted" }, after: { status: "approved" }, fiscal: true });
  await notifyUsers(actor, await zzpUserIds([s.placement?.zzp]), "hoursApproved", shiftParams(s, await instName(s)), s._id);
  return toShiftDTO(actor, updated);
}

/** "Terugsturen met opmerking" (max 200 chars). */
export async function returnHours(actor: Actor, shiftId: string, input: { note: string }): Promise<ShiftDTO> {
  const { note } = parse(returnHoursInput, input);
  const s = await loadShiftForStaff(actor, shiftId);
  if (s.hours?.status === "returned" && s.hours.returnNote === note) return toShiftDTO(actor, s);
  if (!s.hours || s.hours.status !== "submitted") throw ruleError("errors.hours.notSubmitted");
  const updated = await Shift.findOneAndUpdate(
    { _id: s._id, "hours.status": "submitted" },
    { $set: { "hours.status": "returned", "hours.returnNote": note, "hours.decidedBy": oid(actor.id), "hours.decidedAt": now() } },
    { new: true },
  ).lean<IShift>();
  if (!updated) throw new AppError("conflict", "error.conflict");
  await audit(actor, { action: "hours.returned", entity: "shift", entityId: s._id, before: { status: "submitted" }, after: { status: "returned", returnNote: note }, fiscal: true });
  await notifyUsers(actor, await zzpUserIds([s.placement?.zzp]), "hoursReturned", shiftParams(s, await instName(s)), s._id);
  return toShiftDTO(actor, updated);
}

const idsInput = z.object({ shiftIds: z.array(zId).min(1).max(500) });

async function markMany(actor: Actor, shiftIds: string[], field: "invoicedAt" | "paidAt"): Promise<{ updated: number; skipped: number }> {
  assertRole(actor, "admin");
  const { shiftIds: ids } = parse(idsInput, { shiftIds });
  await connectDb();
  const t = now();
  const filter: FilterQuery<IShift> = { _id: { $in: ids.map((i) => oid(i)) }, status: "placed", "hours.status": "approved", [`hours.${field}`]: null };
  const targets = await Shift.find(filter).lean<IShift[]>();
  const set: Record<string, Date> = { [`hours.${field}`]: t };
  if (field === "paidAt") set["hours.invoicedAt"] = t;
  let updated = 0;
  for (const s of targets) {
    const upd = field === "paidAt" && s.hours?.invoicedAt ? { [`hours.${field}`]: t } : set;
    const res = await Shift.updateOne({ _id: s._id, [`hours.${field}`]: null }, { $set: upd });
    if (!res.modifiedCount) continue;
    updated++;
    await audit(actor, { action: field === "invoicedAt" ? "hours.invoiced" : "hours.paid", entity: "shift", entityId: s._id, before: { [field]: null }, after: { [field]: t }, fiscal: true });
    await notifyUsers(actor, await zzpUserIds([s.placement?.zzp]), field === "invoicedAt" ? "invoiced" : "paid", { date: s.date }, s._id);
  }
  return { updated, skipped: ids.length - updated };
}

/** Admin: mark approved hours as invoiced. Lines that are not approved are skipped. */
export function markInvoiced(actor: Actor, shiftIds: string[]) {
  return markMany(actor, shiftIds, "invoicedAt");
}

/** Admin: mark approved hours as paid (also sets invoiced when missing). */
export function markPaid(actor: Actor, shiftIds: string[]) {
  return markMany(actor, shiftIds, "paidAt");
}

export interface HoursTotals {
  lines: number;
  workedMinutes: number;
  amountCents: number;
}

function totals(items: ShiftDTO[]): HoursTotals {
  let workedMinutes = 0;
  let amountCents = 0;
  for (const s of items) {
    if (!s.hours) continue;
    workedMinutes += s.hours.workedMinutes;
    const rate = s.placement?.agreedRateCents ?? s.rateCents;
    if (rate !== null && rate !== undefined) amountCents += Math.round((s.hours.workedMinutes * rate) / 60);
  }
  return { lines: items.length, workedMinutes, amountCents };
}

/** Admin: placed opdrachten of a month with their hours state, plus totals. */
export async function listHoursAdmin(actor: Actor, opts: { month: string; institutionId?: string }): Promise<{ items: ShiftDTO[]; totals: HoursTotals }> {
  assertRole(actor, "admin");
  const month = parse(zMonth, opts.month);
  await connectDb();
  const { from, to } = monthRange(month);
  const filter: FilterQuery<IShift> = { status: "placed", date: { $gte: from, $lte: to } };
  if (opts.institutionId) filter.institution = oid(opts.institutionId);
  const shifts = await Shift.find(filter).sort({ date: 1, start: 1 }).lean<IShift[]>();
  const items = await toShiftDTOs(actor, shifts);
  return { items, totals: totals(items.filter((i) => i.hours)) };
}

/** Zzp: own placements in a month (default: current) with hours and payment state. */
export async function listMyHours(actor: Actor, opts: { month?: string } = {}): Promise<{ items: ShiftDTO[]; totals: HoursTotals; toSubmit: number }> {
  const me = oid(requireZzpProfile(actor));
  const month = opts.month ? parse(zMonth, opts.month) : todayInAmsterdam(now()).slice(0, 7);
  await connectDb();
  const { from, to } = monthRange(month);
  const shifts = await Shift.find({ status: "placed", "placement.zzp": me, date: { $gte: from, $lte: to } }).sort({ date: 1, start: 1 }).lean<IShift[]>();
  const items = await toShiftDTOs(actor, shifts);
  const toSubmit = await Shift.countDocuments({ status: "placed", "placement.zzp": me, startsAt: { $lte: now() }, $or: [{ hours: null }, { "hours.status": "returned" }] });
  return { items, totals: totals(items.filter((i) => i.hours)), toSubmit };
}

/**
 * Admin: monthly hours CSV for invoicing (B-SEC-8): only what invoicing needs (no e-mail/phone),
 * semicolon separated, UTF-8 BOM, Dutch decimal comma. Every export is audited.
 */
export async function exportHoursCsv(actor: Actor, month: string): Promise<{ filename: string; content: string; rows: number }> {
  assertRole(actor, "admin");
  const m = parse(zMonth, month);
  await connectDb();
  const { from, to } = monthRange(m);
  const shifts = await Shift.find({ status: "placed", hours: { $ne: null }, date: { $gte: from, $lte: to } }).sort({ date: 1, start: 1 }).lean<IShift[]>();
  const [insts, zzps] = await Promise.all([
    Institution.find({ _id: { $in: [...new Set(shifts.map((s) => String(s.institution)))] } }, { name: 1 }).lean(),
    ZzpProfile.find({ _id: { $in: [...new Set(shifts.map((s) => String(s.placement!.zzp)))] } }, { name: 1, kvkNumber: 1 }).lean(),
  ]);
  const instMap = new Map(insts.map((i) => [String(i._id), i.name]));
  const zzpMap = new Map(zzps.map((z) => [String(z._id), z]));
  const statusNl = { submitted: "ingediend", approved: "akkoord", returned: "teruggestuurd" } as const;
  const fnNl = { verpleegkundige: "Verpleegkundige", vig: "Verzorgende IG", helpende: "Helpende", begeleider: "Begeleider" } as const;
  const day = (d?: Date | null) => (d ? todayInAmsterdam(d) : "");
  const rows = shifts.map((s) => {
    const zp = zzpMap.get(String(s.placement!.zzp));
    return hoursCsvRow({
      date: s.date,
      institution: instMap.get(String(s.institution)) ?? "",
      department: s.departmentName,
      zzpName: zp?.name ?? "",
      kvkNumber: zp?.kvkNumber ?? "",
      fn: fnNl[s.function],
      start: s.hours!.start,
      end: s.hours!.end,
      breakMin: s.hours!.breakMin,
      rateCents: s.placement?.agreedRateCents ?? s.rateCents ?? null,
      hoursStatus: statusNl[s.hours!.status],
      invoicedAt: day(s.hours!.invoicedAt),
      paidAt: day(s.hours!.paidAt),
    });
  });
  const content = buildCsv([[...HOURS_CSV_HEADER_NL], ...rows]);
  await audit(actor, { action: "export.hours_csv", entity: "export", after: { month: m, rows: rows.length }, fiscal: true });
  return { filename: `next2care-uren-${m}.csv`, content, rows: rows.length };
}
