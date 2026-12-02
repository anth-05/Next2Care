/**
 * i18n for Server Components: `const t = await getT(); t("login.title")`.
 * Locale comes from the `lang` cookie (default "nl"). Client components receive strings as props,
 * or use `translator(locale)` from ./messages with the locale passed down.
 */
import { cookies } from "next/headers";
import { cache } from "react";
import { LANG_COOKIE, LOCALES, type Locale } from "@/lib/constants";
import { translator, type Translator } from "./messages";

export { translate, translator, isMessageKey, type MessageKey, type Translator } from "./messages";

export function toLocale(value: string | null | undefined): Locale {
  return (LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : "nl";
}

export const getLocale = cache(async (): Promise<Locale> => {
  const jar = await cookies();
  return toLocale(jar.get(LANG_COOKIE)?.value);
});

export async function getT(): Promise<Translator> {
  return translator(await getLocale());
}
