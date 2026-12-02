"use server";

import { cookies } from "next/headers";
import { LANG_COOKIE } from "@/lib/constants";
import { getConfig } from "@/server/config";
import { getCurrentUser } from "@/server/session";
import { updateOwnAccount } from "@/server/services/users";
import { toLocale } from "./index";

/** Set the UI language (cookie `lang`, 1 year) and, when signed in, store it on the account. */
export async function setLocaleAction(formData: FormData): Promise<void> {
  const locale = toLocale(String(formData.get("lang") ?? ""));
  const jar = await cookies();
  jar.set(LANG_COOKIE, locale, {
    httpOnly: false,
    secure: getConfig().isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 24 * 3600,
  });
  const actor = await getCurrentUser().catch(() => null);
  if (actor && actor.lang !== locale) await updateOwnAccount(actor, { lang: locale }).catch(() => undefined);
}
