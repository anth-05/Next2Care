/**
 * Tiny message formatter: `{name}` placeholders and ICU-style plurals
 * `{count, plural, =0 {…} one {# item} other {# items}}`. No dependencies; safe on server and client.
 */
import type { Locale } from "@/lib/constants";

export type Params = Record<string, string | number | null | undefined>;

/** Find the matching closing brace for the "{" at `open`. */
function closing(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "{") depth++;
    else if (s[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

function plural(body: string, value: number, locale: Locale, params: Params): string {
  const options: Record<string, string> = {};
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i++;
    const start = i;
    while (i < body.length && body[i] !== "{" && !/\s/.test(body[i])) i++;
    const sel = body.slice(start, i);
    while (i < body.length && body[i] !== "{") i++;
    if (i >= body.length) break;
    const end = closing(body, i);
    if (end < 0) break;
    options[sel] = body.slice(i + 1, end);
    i = end + 1;
  }
  const cat = new Intl.PluralRules(locale === "en" ? "en-GB" : "nl-NL").select(value);
  const chosen = options[`=${value}`] ?? options[cat] ?? options.other ?? "";
  return format(chosen.replace(/#/g, String(value)), params, locale);
}

export function format(template: string, params: Params = {}, locale: Locale = "nl"): string {
  let out = "";
  let i = 0;
  while (i < template.length) {
    const ch = template[i];
    if (ch !== "{") {
      out += ch;
      i++;
      continue;
    }
    const end = closing(template, i);
    if (end < 0) {
      out += template.slice(i);
      break;
    }
    const inner = template.slice(i + 1, end);
    const m = /^\s*(\w+)\s*,\s*plural\s*,([\s\S]*)$/.exec(inner);
    if (m) {
      out += plural(m[2], Number(params[m[1]] ?? 0), locale, params);
    } else {
      const v = params[inner.trim()];
      out += v === null || v === undefined ? `{${inner}}` : String(v);
    }
    i = end + 1;
  }
  return out;
}
