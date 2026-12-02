/**
 * Display formatting for planner and shared screens (ui-spec section 5). Pure, safe on server and client.
 * Dates are "YYYY-MM-DD" in Europe/Amsterdam; we format them as calendar dates (UTC noon) so the
 * visitor's own time zone never shifts the day.
 */
import type { Locale } from "@/lib/constants";

const TZ = "Europe/Amsterdam";
const tag = (locale: Locale) => (locale === "en" ? "en-GB" : "nl-NL");

function calendar(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12));
}

function part(date: string, locale: Locale, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(tag(locale), { ...opts, timeZone: "UTC" }).format(calendar(date));
}

/** "ma 7 dec" / "Mon 7 Dec". */
export function dayShort(date: string, locale: Locale): string {
  return `${part(date, locale, { weekday: "short" })} ${part(date, locale, { day: "numeric" })} ${part(date, locale, { month: "short" })}`.replace(/\./g, "");
}

/** "maandag 7 december 2026" / "Monday 7 December 2026". */
export function dayLong(date: string, locale: Locale): string {
  return `${part(date, locale, { weekday: "long" })} ${part(date, locale, { day: "numeric" })} ${part(date, locale, { month: "long" })} ${part(date, locale, { year: "numeric" })}`;
}

/** Screen-reader date without year: "maandag 7 december" (B-A11Y-5). */
export function daySr(date: string, locale: Locale): string {
  return `${part(date, locale, { weekday: "long" })} ${part(date, locale, { day: "numeric" })} ${part(date, locale, { month: "long" })}`;
}

/** Day rail parts: weekday short, day number, month short. */
export function railParts(date: string, locale: Locale): { weekday: string; day: string; month: string } {
  return {
    weekday: part(date, locale, { weekday: "short" }).replace(/\./g, ""),
    day: part(date, locale, { day: "numeric" }),
    month: part(date, locale, { month: "short" }).replace(/\./g, ""),
  };
}

/** "7 dec 2026" (chips like "BIG gecontroleerd 12 mrt 2026"). Accepts an ISO instant or a date. */
export function dateChip(isoOrDate: string, locale: Locale): string {
  const date = isoOrDate.length > 10 ? amsterdamDate(isoOrDate) : isoOrDate;
  return `${part(date, locale, { day: "numeric" })} ${part(date, locale, { month: "short" })} ${part(date, locale, { year: "numeric" })}`.replace(/\./g, "");
}

/** ISO instant → "YYYY-MM-DD" in Amsterdam. */
export function amsterdamDate(iso: string): string {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso))) p[x.type] = x.value;
  return `${p.year}-${p.month}-${p.day}`;
}

/** ISO instant → "14:10" in Amsterdam. */
export function amsterdamTime(iso: string): string {
  return new Intl.DateTimeFormat("nl-NL", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

/** "2026-12-07" + n days. */
export function plusDays(date: string, n: number): string {
  const d = calendar(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** ISO-8601 week number. */
export function isoWeek(date: string): number {
  const d = calendar(date);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/** "7–13 dec 2026" or "28 dec – 3 jan 2027". */
export function weekRange(days: string[], locale: Locale): string {
  const a = days[0];
  const b = days[days.length - 1];
  const dA = part(a, locale, { day: "numeric" });
  const dB = part(b, locale, { day: "numeric" });
  const mA = part(a, locale, { month: "short" }).replace(/\./g, "");
  const mB = part(b, locale, { month: "short" }).replace(/\./g, "");
  const y = part(b, locale, { year: "numeric" });
  return mA === mB ? `${dA}–${dB} ${mB} ${y}` : `${dA} ${mA} – ${dB} ${mB} ${y}`;
}

/** € 42,50 / €42.50 */
export function money(cents: number, locale: Locale): string {
  return new Intl.NumberFormat(tag(locale), { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** 450 → "7,5 u" / "7.5 h" (short form for strips). */
export function hoursShort(minutes: number, locale: Locale): string {
  const h = Math.round((minutes / 60) * 100) / 100;
  const n = new Intl.NumberFormat(tag(locale), { maximumFractionDigits: 2 }).format(h);
  return locale === "en" ? `${n} h` : `${n} u`;
}

/** 450 → "7 u 30 min" / "7 h 30 min". */
export function hoursLong(minutes: number, locale: Locale): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const u = locale === "en" ? "h" : "u";
  if (!m) return `${h} ${u}`;
  if (!h) return `${m} min`;
  return `${h} ${u} ${m} min`;
}

/** "HH:MM" → minutes, or null. */
export function toMinutes(time: string | null | undefined): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** "42,50" / "42.5" / "€ 42" → 4250, "" → null, invalid → NaN. */
export function euroToCents(value: string): number | null {
  const v = value.replace(/[€\s]/g, "").replace(",", ".");
  if (!v) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(v)) return Number.NaN;
  return Math.round(Number(v) * 100);
}

/** 4250 → "42,50" (form input value). */
export function centsToInput(cents: number | null | undefined, locale: Locale): string {
  if (cents === null || cents === undefined) return "";
  const s = (cents / 100).toFixed(2);
  return locale === "en" ? s : s.replace(".", ",");
}
