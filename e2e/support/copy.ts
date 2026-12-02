/**
 * The app's own Dutch strings (src/i18n), so tests use exactly what the screens show.
 *   t("login.submit") → "Inloggen"
 * Dates and times are formatted here the way ui-spec section 5 prescribes.
 */
import { translate, type MessageKey } from "@/i18n/messages";

type Params = Record<string, string | number>;

export function t(key: MessageKey | string, params?: Params): string {
  return translate("nl", key, params);
}

/** Exact match on the full string, tolerant of surrounding whitespace. */
export function exact(key: MessageKey | string, params?: Params): RegExp {
  return new RegExp(`^\\s*${escapeRe(t(key, params))}\\s*$`);
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** "07:00–15:00" as shown on strips; also matches a plain hyphen or "07:00 tot 15:00" (aria-label). */
export function timeRange(start: string, end: string): RegExp {
  return new RegExp(`${escapeRe(start)}\\s*(?:[–-]|tot)\\s*${escapeRe(end)}`);
}

/** "€ 43,25" in nl-NL, tolerant of a normal or narrow no-break space. */
export function euro(cents: number): RegExp {
  const s = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(cents / 100);
  return new RegExp(escapeRe(s).replace(/\s/g, "\\s?"));
}

/** Month string "YYYY-MM" of a date. */
export const monthOf = (date: string) => date.slice(0, 7);
