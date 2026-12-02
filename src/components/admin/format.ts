/**
 * Formatting helpers for the admin screens (ui-spec section 5). Pure, safe on server and client.
 * Date-only strings ("YYYY-MM-DD") are formatted in UTC so they never shift a day; instants (ISO) in
 * Europe/Amsterdam. Times stay 24-hour in both languages.
 */
import type { Locale } from "@/lib/constants";

const TZ = "Europe/Amsterdam";
const tag = (l: Locale) => (l === "en" ? "en-GB" : "nl-NL");

function utcDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1, 12));
}

function parts(d: Date, l: Locale, opts: Intl.DateTimeFormatOptions, tz: string) {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat(tag(l), { ...opts, timeZone: tz }).formatToParts(d)) out[p.type] = p.value;
  return out;
}

/** "ma 7 dec" / "Mon 7 Dec". */
export function dayShort(date: string, l: Locale): string {
  const p = parts(utcDate(date), l, { weekday: "short", day: "numeric", month: "short" }, "UTC");
  return `${p.weekday.replace(".", "")} ${p.day} ${p.month.replace(".", "")}`;
}

/** "maandag 7 december 2026" / "Monday 7 December 2026". */
export function dayLong(date: string, l: Locale, withYear = true): string {
  const p = parts(utcDate(date), l, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, "UTC");
  return `${p.weekday} ${p.day} ${p.month}${withYear ? ` ${p.year}` : ""}`;
}

/** Screen-reader date without year: "maandag 7 december". */
export const daySr = (date: string, l: Locale) => dayLong(date, l, false);

/** Weekday + day number for the day rail. */
export function railParts(date: string, l: Locale): { weekday: string; day: string; month: string } {
  const p = parts(utcDate(date), l, { weekday: "short", day: "numeric", month: "short" }, "UTC");
  return { weekday: p.weekday.replace(".", ""), day: p.day, month: p.month.replace(".", "") };
}

/** "12 mrt 2026" from an ISO instant or a date string. */
export function dateMedium(value: string, l: Locale): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? utcDate(value) : new Date(value);
  const tz = /^\d{4}-\d{2}-\d{2}$/.test(value) ? "UTC" : TZ;
  const p = parts(d, l, { day: "numeric", month: "short", year: "numeric" }, tz);
  return `${p.day} ${p.month.replace(".", "")} ${p.year}`;
}

/** "2 dec 14:10" (year added when not the current year). */
export function dateTime(iso: string, l: Locale): string {
  const d = new Date(iso);
  const p = parts(d, l, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, TZ);
  const thisYear = parts(new Date(), l, { year: "numeric" }, TZ).year;
  return `${p.day} ${p.month.replace(".", "")}${p.year !== thisYear ? ` ${p.year}` : ""} ${p.hour}:${p.minute}`;
}

/** "14:10" in Amsterdam. */
export function timeOf(iso: string, l: Locale): string {
  const p = parts(new Date(iso), l, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, TZ);
  return `${p.hour}:${p.minute}`;
}

/** Date in Amsterdam ("YYYY-MM-DD") of an ISO instant. */
export function isoDay(iso: string): string {
  const p = parts(new Date(iso), "nl", { year: "numeric", month: "2-digit", day: "2-digit" }, TZ);
  return `${p.year}-${p.month}-${p.day}`;
}

/** "€ 42,50" / "€42.50". */
export function money(cents: number, l: Locale): string {
  return new Intl.NumberFormat(tag(l), { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** Input value for a rate field: 4250 → "42,50" (nl) / "42.50" (en). */
export function centsInput(cents: number | null | undefined, l: Locale): string {
  if (cents === null || cents === undefined) return "";
  const s = (cents / 100).toFixed(2);
  return l === "nl" ? s.replace(".", ",") : s;
}

/** 450 → "7,5 u" / "7.5 h". */
export function hoursShort(minutes: number, l: Locale): string {
  const n = new Intl.NumberFormat(tag(l), { maximumFractionDigits: 2 }).format(minutes / 60);
  return `${n} ${l === "en" ? "h" : "u"}`;
}

/** 450 → "7 u 30 min" / "7 h 30 min". */
export function hoursLong(minutes: number, l: Locale): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const u = l === "en" ? "h" : "u";
  if (!m) return `${h} ${u}`;
  if (!h) return `${m} min`;
  return `${h} ${u} ${m} min`;
}

/** "december 2026" / "December 2026" for "2026-12". */
export function monthLabel(month: string, l: Locale): string {
  const p = parts(utcDate(`${month}-01`), l, { month: "long", year: "numeric" }, "UTC");
  return `${p.month} ${p.year}`;
}

/** ISO week number of a date string. */
export function isoWeek(date: string): number {
  const d = utcDate(date);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86_400_000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

/** "7–13 dec 2026" for a week (first and last date). */
export function rangeLabel(from: string, to: string, l: Locale): string {
  const a = parts(utcDate(from), l, { day: "numeric", month: "short", year: "numeric" }, "UTC");
  const b = parts(utcDate(to), l, { day: "numeric", month: "short", year: "numeric" }, "UTC");
  const am = a.month.replace(".", "");
  const bm = b.month.replace(".", "");
  if (am === bm && a.year === b.year) return `${a.day}–${b.day} ${bm} ${b.year}`;
  if (a.year === b.year) return `${a.day} ${am} – ${b.day} ${bm} ${b.year}`;
  return `${a.day} ${am} ${a.year} – ${b.day} ${bm} ${b.year}`;
}

/** Add months to "YYYY-MM". */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** First name for toasts (B-SEC-9: no more personal data than a first name). */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";
