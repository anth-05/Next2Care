/**
 * Pure business rules, ported from the prototype (timeProblem, conflicts, statusOf, exportCsv, ...).
 * No database, no Next.js, no I/O: every function is deterministic given its inputs (pass `now` explicitly).
 * Dates are "YYYY-MM-DD" strings in Europe/Amsterdam, times "HH:MM"; an end time at or before the
 * start time means the opdracht ends the next day (overnight).
 */
import {
  BIG_REQUIRED_FUNCTIONS,
  type BigResult,
  type CareFunction,
  type DisplayStatus,
  type HoursStatus,
  type ShiftStatus,
  type SignupStatus,
} from "@/lib/constants";

export const TIME_ZONE = "Europe/Amsterdam";
export const MAX_SHIFT_MINUTES = 12 * 60;
const DAY_MS = 86_400_000;

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "HH:MM" → minutes after midnight, or null when invalid. */
export function parseTime(value: string | null | undefined): number | null {
  if (typeof value !== "string") return null;
  const m = TIME_RE.exec(value.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** True for a real calendar date in "YYYY-MM-DD" form. */
export function isValidDate(value: string | null | undefined): value is string {
  if (typeof value !== "string") return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export function isValidMonth(value: string | null | undefined): value is string {
  return typeof value === "string" && MONTH_RE.test(value);
}

/** Days since 1970-01-01 for a date string (calendar arithmetic, no time zone). */
function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

function fromDayNumber(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(dayNumber(date) + days);
}

/** Add calendar months, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** Monday of the ISO week containing `date`. */
export function mondayOf(date: string): string {
  const n = dayNumber(date);
  const dow = (n + 3) % 7; // 1970-01-01 was a Thursday → Monday = 0
  return fromDayNumber(n - dow);
}

/** The seven dates of the week starting at the Monday of `date`. */
export function weekDates(date: string): string[] {
  const start = mondayOf(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/* ------------------------------------------------------------------ */
/* Time zone (Europe/Amsterdam)                                        */
/* ------------------------------------------------------------------ */

const partsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function zonedParts(at: Date): { date: string; minutes: number; asUtcMs: number } {
  const p: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(at)) p[part.type] = part.value;
  const date = `${p.year}-${p.month}-${p.day}`;
  const minutes = Number(p.hour) * 60 + Number(p.minute);
  const asUtcMs = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return { date, minutes, asUtcMs };
}

/** Today's date in Europe/Amsterdam. */
export function todayInAmsterdam(now: Date): string {
  return zonedParts(now).date;
}

/** Offset of Amsterdam from UTC in minutes at a given instant (60 in winter, 120 in summer). */
function offsetMinutes(at: Date): number {
  const ms = Math.floor(at.getTime() / 1000) * 1000;
  return Math.round((zonedParts(new Date(ms)).asUtcMs - ms) / 60_000);
}

/** Convert an Amsterdam wall-clock date + "HH:MM" into a UTC instant. */
export function amsterdamToUtc(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const mins = parseTime(time) ?? 0;
  const guess = Date.UTC(y, m - 1, d, Math.floor(mins / 60), mins % 60);
  const off1 = offsetMinutes(new Date(guess));
  let t = guess - off1 * 60_000;
  const off2 = offsetMinutes(new Date(t));
  if (off2 !== off1) t = guess - off2 * 60_000;
  return new Date(t);
}

/** Start and end instants of an opdracht (end on the next day when overnight). */
export function shiftInstants(date: string, start: string, end: string): { startsAt: Date; endsAt: Date } {
  const startsAt = amsterdamToUtc(date, start);
  const s = parseTime(start) ?? 0;
  const e = parseTime(end) ?? 0;
  const endsAt = amsterdamToUtc(e <= s ? addDays(date, 1) : date, end);
  return { startsAt, endsAt };
}

/** A date before today (Amsterdam) is in the past. Today itself is allowed. */
export function isPastDate(date: string, now: Date): boolean {
  return date < todayInAmsterdam(now);
}

/** True once the opdracht has started (hours can be submitted from that moment). */
export function hasStarted(date: string, start: string, now: Date): boolean {
  return amsterdamToUtc(date, start).getTime() <= now.getTime();
}

/* ------------------------------------------------------------------ */
/* Durations and time problems                                         */
/* ------------------------------------------------------------------ */

/** [start, end] in minutes; end gets +24h when it is at or before start (overnight). */
export function span(start: string, end: string): [number, number] {
  const s = parseTime(start) ?? 0;
  let e = parseTime(end) ?? 0;
  if (e <= s) e += 1440;
  return [s, e];
}

export function durationMinutes(start: string, end: string): number {
  const [s, e] = span(start, end);
  return e - s;
}

export function isOvernight(start: string, end: string): boolean {
  const s = parseTime(start);
  const e = parseTime(end);
  return s !== null && e !== null && e < s;
}

/** Worked minutes = duration minus break, never negative. */
export function workedMinutes(start: string, end: string, breakMin: number): number {
  return Math.max(0, durationMinutes(start, end) - (Number(breakMin) || 0));
}

export type TimeProblem =
  | { key: "errors.time.missing" }
  | { key: "errors.time.invalid" }
  | { key: "form.opdracht.error.same" }
  | { key: "form.opdracht.error.tooLong"; params: { hours: string; overnight: number } }
  | { key: "errors.time.breakInvalid" }
  | { key: "form.opdracht.error.break" };

/**
 * Human-error checks on times (prototype timeProblem): returns the problem or null when fine.
 * Refuses: missing/invalid times, start = end, longer than 12 h, break >= duration.
 */
export function timeProblem(start: string | undefined, end: string | undefined, breakMin: number | undefined): TimeProblem | null {
  if (!start || !end) return { key: "errors.time.missing" };
  const s = parseTime(start);
  const e = parseTime(end);
  if (s === null || e === null) return { key: "errors.time.invalid" };
  if (s === e) return { key: "form.opdracht.error.same" };
  const len = durationMinutes(start, end);
  if (len > MAX_SHIFT_MINUTES) {
    return { key: "form.opdracht.error.tooLong", params: { hours: formatHoursNl(len), overnight: e < s ? 1 : 0 } };
  }
  const brk = breakMin ?? 0;
  if (!Number.isInteger(brk) || brk < 0) return { key: "errors.time.breakInvalid" };
  if (brk >= len) return { key: "form.opdracht.error.break" };
  return null;
}

/* ------------------------------------------------------------------ */
/* Overlap and availability                                            */
/* ------------------------------------------------------------------ */

export interface TimeSlot {
  date: string;
  start: string;
  end: string;
}

/** Absolute minute range on a calendar line (no DST), good enough to compare slots. */
export function absoluteSpan(slot: TimeSlot): [number, number] {
  const base = dayNumber(slot.date) * 1440;
  const [s, e] = span(slot.start, slot.end);
  return [base + s, base + e];
}

/** Two opdrachten overlap when their ranges intersect, including across midnight. Touching ends do not overlap. */
export function overlaps(a: TimeSlot, b: TimeSlot): boolean {
  const [a1, a2] = absoluteSpan(a);
  const [b1, b2] = absoluteSpan(b);
  return a1 < b2 && b1 < a2;
}

/** First slot in `others` that overlaps `target`, or undefined. */
export function findConflict<T extends TimeSlot>(target: TimeSlot, others: readonly T[]): T | undefined {
  return others.find((o) => overlaps(target, o));
}

/** The zzp'er marked this date as "niet beschikbaar". */
export function isUnavailable(unavailable: readonly string[] | undefined, date: string): boolean {
  return Boolean(unavailable && unavailable.includes(date));
}

/* ------------------------------------------------------------------ */
/* BIG gate (B-CHK-4)                                                  */
/* ------------------------------------------------------------------ */

export interface BigCheck {
  bigResult?: BigResult | null;
  bigCheckedAt?: Date | null;
}

export type BigGateProblem = "errors.big.missing" | "errors.big.notRegistered" | "errors.big.expired";

/**
 * Verpleegkundige may only be offered/placed with BIG result "registered" (geregistreerd, geen beperking), checked within `maxMonths`.
 * Returns null when allowed (or when the function needs no BIG check).
 */
export function bigGate(fn: CareFunction, check: BigCheck | null | undefined, now: Date, maxMonths: number): BigGateProblem | null {
  if (!BIG_REQUIRED_FUNCTIONS.includes(fn)) return null;
  if (!check || !check.bigResult || !check.bigCheckedAt) return "errors.big.missing";
  if (check.bigResult !== "registered") return "errors.big.notRegistered";
  const checked = todayInAmsterdam(new Date(check.bigCheckedAt));
  const limit = addMonths(todayInAmsterdam(now), -maxMonths);
  if (checked < limit) return "errors.big.expired";
  return null;
}

/* ------------------------------------------------------------------ */
/* Rates (B-DBA-7)                                                     */
/* ------------------------------------------------------------------ */

/** True when a known rate is at or below the presumption threshold. Warns only; never blocks. */
export function rateWarning(rateCents: number | null | undefined, thresholdCents: number): boolean {
  return typeof rateCents === "number" && rateCents <= thresholdCents;
}

/** Amount in cents for worked minutes at an hourly rate in cents (rounded half up). */
export function amountCents(minutes: number, rateCents: number): number {
  return Math.round((minutes * rateCents) / 60);
}

/* ------------------------------------------------------------------ */
/* Derived status                                                      */
/* ------------------------------------------------------------------ */

export interface StatusInput {
  status: ShiftStatus;
  signups?: readonly { status: SignupStatus }[];
  hours?: { status: HoursStatus; invoicedAt?: Date | null; paidAt?: Date | null } | null;
}

/** Display status (prototype statusOf + ui-spec 2.2 priority): geannuleerd › betaald › … › aangemeld › open. */
export function deriveStatus(s: StatusInput): DisplayStatus {
  if (s.status === "cancelled") return "geannuleerd";
  if (s.status === "placed") {
    const h = s.hours;
    if (!h) return "geplaatst";
    if (h.paidAt) return "betaald";
    if (h.invoicedAt) return "gefactureerd";
    if (h.status === "approved") return "urenAkkoord";
    if (h.status === "returned") return "teruggestuurd";
    return "urenIngediend";
  }
  if (s.status === "offered") return "aangeboden";
  if ((s.signups ?? []).some((x) => x.status === "pending")) return "aangemeld";
  return "open";
}

/** Can the opdracht still be cancelled? Only before hours are submitted. */
export function canCancel(s: StatusInput): boolean {
  return s.status !== "cancelled" && !s.hours;
}

/* ------------------------------------------------------------------ */
/* Formatting and CSV                                                  */
/* ------------------------------------------------------------------ */

/** 450 minutes → "7,50" (Dutch decimal comma, two decimals). */
export function formatHoursNl(minutes: number): string {
  return (minutes / 60).toFixed(2).replace(".", ",");
}

/** 3850 → "38,50". */
export function formatCentsNl(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

/** "38,50" / "38.5" / "38" → 3850, or null when not a valid amount. */
export function parseEuroToCents(value: string): number | null {
  const v = value.trim().replace(/^€\s*/, "");
  const m = /^(\d{1,4})(?:[.,](\d{1,2}))?$/.exec(v);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

const CSV_INJECTION = /^[=+\-@\t\r]/;

/** One CSV cell: quoted, inner quotes doubled, formula-injection guarded. */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && CSV_INJECTION.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** One semicolon-separated CSV row. */
export function csvRow(cells: readonly (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(";");
}

/** Whole CSV file: UTF-8 BOM (for Excel), CRLF line endings. */
export function buildCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return "﻿" + rows.map(csvRow).join("\r\n") + "\r\n";
}

export interface HoursCsvInput {
  date: string;
  institution: string;
  department: string;
  zzpName: string;
  kvkNumber: string;
  fn: string;
  start: string;
  end: string;
  breakMin: number;
  rateCents: number | null;
  hoursStatus: string;
  invoicedAt: string;
  paidAt: string;
}

export const HOURS_CSV_HEADER_NL = [
  "Datum",
  "Zorginstelling",
  "Afdeling",
  "Zzp'er",
  "KvK-nummer",
  "Functie",
  "Begin",
  "Eind",
  "Pauze (min)",
  "Uren",
  "Tarief (EUR/uur)",
  "Bedrag (EUR)",
  "Status uren",
  "Gefactureerd op",
  "Betaald op",
] as const;

/** CSV row for the monthly hours export (prototype exportCsv, plus rate and amount). */
export function hoursCsvRow(r: HoursCsvInput): (string | number)[] {
  const mins = workedMinutes(r.start, r.end, r.breakMin);
  return [
    r.date,
    r.institution,
    r.department,
    r.zzpName,
    r.kvkNumber,
    r.fn,
    r.start,
    r.end,
    r.breakMin,
    formatHoursNl(mins),
    r.rateCents === null ? "" : formatCentsNl(r.rateCents),
    r.rateCents === null ? "" : formatCentsNl(amountCents(mins, r.rateCents)),
    r.hoursStatus,
    r.invoicedAt,
    r.paidAt,
  ];
}

/** Last day of the given "YYYY-MM" month. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}
