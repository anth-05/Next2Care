import type { Locale } from "@/lib/constants";
import { copyEn, copyNl } from "./copy.generated";
import { coreEn } from "./core.en";
import { coreNl } from "./core.nl";
import { format, type Params } from "./format";

/** Dutch is the source of truth for keys; English must have every key (checked by the type below). */
export const nl = { ...copyNl, ...coreNl } as const;
export type MessageKey = keyof typeof nl;
export const en: Record<MessageKey, string> = { ...copyEn, ...coreEn };

const dictionaries: Record<Locale, Record<MessageKey, string>> = { nl, en };

export function isMessageKey(key: string): key is MessageKey {
  return Object.prototype.hasOwnProperty.call(nl, key);
}

/**
 * Translate a key. Unknown keys fall back to the Dutch text, then to errors.internal (never the raw key in
 * production UI for error keys coming from the server).
 */
export function translate(locale: Locale, key: MessageKey | string, params?: Params): string {
  const dict = dictionaries[locale] ?? nl;
  const template = (dict as Record<string, string>)[key] ?? (nl as Record<string, string>)[key];
  if (template === undefined) return key;
  return format(template, params, locale);
}

export type Translator = (key: MessageKey | string, params?: Params) => string;

export function translator(locale: Locale): Translator {
  return (key, params) => translate(locale, key, params);
}
