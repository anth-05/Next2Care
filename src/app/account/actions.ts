"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LANG_COOKIE } from "@/lib/constants";
import { changePassword } from "@/server/auth";
import { getConfig } from "@/server/config";
import { toActionError, type ActionError } from "@/server/errors";
import { logoutEverywhere, requestDeletion, setNotifyPrefs, updateOwnAccount, withdrawDeletionRequest } from "@/server/services";
import { clearSessionCookie, readSessionToken, requireUser } from "@/server/session";

export type AccountResult = { ok: true } | ActionError;

/** Change own password; other sessions are revoked, this one is kept. */
export async function changePasswordAction(fd: FormData): Promise<AccountResult> {
  const actor = await requireUser();
  const current = String(fd.get("currentPassword") ?? "");
  const next = String(fd.get("newPassword") ?? "");
  const fields: Record<string, string> = {};
  if (!current) fields.currentPassword = "errors.field.required";
  if (!next) fields.newPassword = "errors.field.required";
  else if (next.length > 200) fields.newPassword = "errors.password.tooLong";
  if (Object.keys(fields).length) return { ok: false, code: "validation", messageKey: "errors.validation", fields };
  try {
    await changePassword(actor, current, next, (await readSessionToken()) ?? undefined);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** Language: stored on the account and in the `lang` cookie. */
export async function setLanguageAction(lang: string): Promise<AccountResult> {
  const actor = await requireUser();
  const locale = lang === "en" ? "en" : "nl";
  try {
    await updateOwnAccount(actor, { lang: locale });
    const jar = await cookies();
    jar.set(LANG_COOKIE, locale, { httpOnly: false, secure: getConfig().isProduction, sameSite: "lax", path: "/", maxAge: 365 * 24 * 3600 });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** Notification mutes per group (B-MAIL-2). `receive` lists the groups the user keeps. */
export async function setNotifyAction(receive: string[], mutable: string[]): Promise<AccountResult> {
  const actor = await requireUser();
  try {
    await setNotifyPrefs(actor, { muted: mutable.filter((g) => !receive.includes(g)) });
    revalidatePath("/account");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** "Uitloggen op alle apparaten": revokes every session, including this one. */
export async function logoutEverywhereAction(): Promise<void> {
  const actor = await requireUser();
  await logoutEverywhere(actor);
  await clearSessionCookie();
  redirect("/login");
}

export async function requestDeletionAction(): Promise<AccountResult> {
  const actor = await requireUser();
  try {
    await requestDeletion(actor);
    revalidatePath("/account");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function withdrawDeletionAction(): Promise<AccountResult> {
  const actor = await requireUser();
  try {
    await withdrawDeletionRequest(actor);
    revalidatePath("/account");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
