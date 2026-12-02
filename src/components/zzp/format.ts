/**
 * Formatting for the zzp screens (ui-spec section 5). Pure and deterministic so server and client
 * render the same text (no hydration drift): dates are "YYYY-MM-DD" strings in Europe/Amsterdam,
 * instants are ISO strings, money is integer cents.
 */
import type { Locale } from "@/lib/constants";
import { translate } from "@/i18n/messages";

const TZ = "Europe/Amsterdam";
const tag = (l: Locale) => (l === "en" ? "en-GB" : "nl-NL");

/** "2026-12-07" → a Date at noon UTC (safe for formatting the calendar day with timeZone UTC). */
export function dateFromIso(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1, 12));
}

function part(date: Date, locale: Locale, opts: Intl.DateTimeFormatOptions, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat(tag(locale), { ...opts, timeZone }).format(date).replace(/\.$/, "");
}

/** "ma 7 dec" / "Mon 7 Dec". */
export function fmtDay(date: string, locale: Locale): string {
  const d = dateFromIso(date);
  return `${part(d, locale, { weekday: "short" })} ${d.getUTCDate()} ${part(d, locale, { month: "short" })}`;
}

/** "maandag 7 december" (screen-reader and detail heads). */
export function fmtDayLong(date: string, locale: Locale): string {
  const d = dateFromIso(date);
  return `${part(d, locale, { weekday: "long" })} ${d.getUTCDate()} ${part(d, locale, { month: "long" })}`;
}

/** "maandag 7 december 2026". */
export function fmtDayFull(date: string, locale: Locale): string {
  return `${fmtDayLong(date, locale)} ${date.slice(0, 4)}`;
}

export function fmtWeekdayShort(date: string, locale: Locale): string {
  return part(dateFromIso(date), locale, { weekday: "short" });
}

export function fmtMonthShort(date: string, locale: Locale): string {
  return part(dateFromIso(date), locale, { month: "short" });
}

/** "december 2026" for a "YYYY-MM" month. */
export function fmtMonth(month: string, locale: Locale): string {
  return part(dateFromIso(`${month}-01`), locale, { month: "long", year: "numeric" });
}

/** Calendar date of an ISO instant in Amsterdam, as "YYYY-MM-DD". */
export function isoToDate(iso: string): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  return p;
}

/** "HH:MM" of an ISO instant in Amsterdam. */
export function isoToTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

/** "do 10 dec 18:00" for an ISO instant (offer expiry). */
export function fmtDateTime(iso: string, locale: Locale): string {
  return `${fmtDay(isoToDate(iso), locale)} ${isoToTime(iso)}`;
}

/** "7 dec 2026" style date of an ISO instant (check dates, paid on). */
export function fmtDate(iso: string, locale: Locale): string {
  const date = isoToDate(iso);
  const d = dateFromIso(date);
  return `${d.getUTCDate()} ${part(d, locale, { month: "short" })} ${date.slice(0, 4)}`;
}

/** "€ 42,50" / "€42.50". */
export function fmtMoney(cents: number, locale: Locale): string {
  return new Intl.NumberFormat(tag(locale), { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** "€ 42,50 /u", or "Tarief in overleg". */
export function fmtRate(cents: number | null | undefined, locale: Locale): string {
  if (cents === null || cents === undefined) return translate(locale, "common.rateUnknown");
  return `${fmtMoney(cents, locale)} ${translate(locale, "common.perHour")}`;
}

/** Screen-reader rate: "€ 42,50 per uur". */
export function srRate(cents: number | null | undefined, locale: Locale): string {
  if (cents === null || cents === undefined) return translate(locale, "common.rateUnknown");
  return translate(locale, "a11y.rate", { amount: fmtMoney(cents, locale) });
}

/** 450 → "7,5 u" / "7.5 h". */
export function fmtHoursShort(minutes: number, locale: Locale): string {
  const h = new Intl.NumberFormat(tag(locale), { maximumFractionDigits: 2 }).format(minutes / 60);
  return translate(locale, "common.hoursShort", { h });
}

/** 450 → "7 u 30 min" / "7 h 30 min". */
export function fmtHoursLong(minutes: number, locale: Locale): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hs = translate(locale, "common.hoursShort", { h });
  return m ? `${hs} ${m} min` : hs;
}

/** "07:00–15:00". */
export function fmtTimeRange(start: string, end: string): string {
  return `${start}–${end}`;
}

/** Next calendar day of a "YYYY-MM-DD" date. */
export function nextDate(date: string): string {
  const d = dateFromIso(date);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** "maandag 7 december, 07:00 tot 15:00" (B-A11Y-5); overnight names both days. */
export function srTimeRange(date: string, start: string, end: string, overnight: boolean, locale: Locale): string {
  return overnight
    ? translate(locale, "a11y.timeRange.overnight", { date: fmtDayLong(date, locale), start, nextDate: fmtDayLong(nextDate(date), locale), end })
    : translate(locale, "a11y.timeRange", { date: fmtDayLong(date, locale), start, end });
}

/** Google Maps directions to an address: opens the visitor's own maps app (D7, no embed). */
export function routeUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

/** First name for "Hoi {firstName}". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
