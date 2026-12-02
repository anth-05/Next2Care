import type { Metadata } from "next";
import { getT } from "@/i18n";

/** `<title>` per screen: "[Pagina] · Next2Care Planning" (ui-spec 5). Never personal data (B-SEC-9). */
export async function adminTitle(key: string): Promise<Metadata> {
  const t = await getT();
  return { title: `${t(key)} · ${t("common.appName")}` };
}

/** Read one search param as a string. */
export function sp(params: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = params[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.length < 100 ? s : undefined;
}

export const isId = (v: string | undefined): v is string => Boolean(v && /^[a-f\d]{24}$/i.test(v));
export const isDate = (v: string | undefined): v is string => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));
export const isMonth = (v: string | undefined): v is string => Boolean(v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v));
