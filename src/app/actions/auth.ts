"use server";

import { redirect } from "next/navigation";
import { acceptTerms, consumeToken, login, logout } from "@/server/auth";
import { toActionError, type ActionError } from "@/server/errors";
import { clearSessionCookie, getCurrentUser, homeFor, readSessionToken, setSessionCookie } from "@/server/session";
import { z } from "@/server/validation";

export type FormState = { ok: true } | ActionError | null;

const loginSchema = z.object({
  email: z.string().trim().min(1, "login.error.emailEmpty").max(254),
  password: z.string().min(1, "login.error.passwordEmpty").max(200),
});

/** Login form (useActionState). Generic error on any failure (B-SEC-3). */
export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let target: string;
  try {
    const data = loginSchema.parse({ email: formData.get("email") ?? "", password: formData.get("password") ?? "" });
    const { session, actor } = await login(data.email, data.password);
    await setSessionCookie(session);
    target = homeFor(actor.role);
  } catch (e) {
    return toActionError(e);
  }
  redirect(target);
}

export async function logoutAction(): Promise<void> {
  const token = await readSessionToken();
  const actor = await getCurrentUser().catch(() => null);
  await logout(token, actor).catch(() => undefined);
  await clearSessionCookie();
  redirect("/login");
}

const passwordSchema = z
  .object({
    password: z.string().max(200),
    passwordRepeat: z.string().max(200),
    acceptTerms: z.boolean(),
  })
  .refine((v) => v.password === v.passwordRepeat, { path: ["passwordRepeat"], message: "password.error.mismatch" });

/** Set a password from an invite (with terms acknowledgement) or a reset link. */
export async function setPasswordAction(type: "invite" | "reset", token: string, _prev: FormState, formData: FormData): Promise<FormState> {
  let target: string;
  try {
    const data = passwordSchema.parse({
      password: String(formData.get("password") ?? ""),
      passwordRepeat: String(formData.get("passwordRepeat") ?? ""),
      acceptTerms: formData.get("acceptTerms") === "on",
    });
    const { session, actor } = await consumeToken(type, token, data.password, { acceptTerms: data.acceptTerms });
    await setSessionCookie(session);
    target = homeFor(actor.role);
  } catch (e) {
    return toActionError(e);
  }
  redirect(target);
}

/** Terms acknowledgement gate (/akkoord). */
export async function acceptTermsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (formData.get("acceptTerms") !== "on") {
    return { ok: false, code: "validation", messageKey: "terms.error.unchecked", fields: { acceptTerms: "terms.error.unchecked" } };
  }
  try {
    await acceptTerms(actor);
  } catch (e) {
    return toActionError(e);
  }
  redirect(homeFor(actor.role));
}
