"use server";

/**
 * Admin Server Actions for accounts: invite (returns the one-time link to copy; no e-mail in v1, D2),
 * reissue invite, reset link, deactivate / reactivate.
 */
import { dateTime } from "@/components/admin/format";
import type { ActionResult } from "@/components/admin/result";
import { getLocale } from "@/i18n";
import { FUNCTIONS, type CareFunction, type Role } from "@/lib/constants";
import { createResetLink, deactivateUser, inviteUser, reactivateUser, reissueInvite } from "@/server/services";
import { adminAction, str } from "../_lib/action";

export interface LinkResult {
  url: string;
  /** Translated "send this link…" sentence incl. the expiry. */
  note: string;
}

export async function inviteAction(_prev: unknown, fd: FormData): Promise<ActionResult<LinkResult>> {
  const locale = await getLocale();
  return adminAction(async (actor, t) => {
    const role = str(fd, "role") as Role;
    const functions = fd.getAll("functions").filter((v): v is CareFunction => typeof v === "string" && (FUNCTIONS as readonly string[]).includes(v));
    const res = await inviteUser(actor, {
      role,
      name: str(fd, "name"),
      email: str(fd, "email"),
      institutionId: role === "planner" ? str(fd, "institutionId") || null : null,
      functions: role === "zzp" ? functions : [],
    });
    return {
      message: t("admin.accounts.invited"),
      data: { url: res.inviteUrl, note: t("admin.accounts.invite.result", { name: res.user.name, datetime: dateTime(res.expiresAt, locale) }) },
    };
  });
}

export async function reissueInviteAction(_prev: unknown, fd: FormData): Promise<ActionResult<LinkResult>> {
  const locale = await getLocale();
  return adminAction(async (actor, t) => {
    const res = await reissueInvite(actor, str(fd, "userId"));
    return { message: t("admin.accounts.linkReady"), data: { url: res.inviteUrl, note: t("admin.accounts.invite.result", { name: str(fd, "name"), datetime: dateTime(res.expiresAt, locale) }) } };
  });
}

export async function resetLinkAction(_prev: unknown, fd: FormData): Promise<ActionResult<LinkResult>> {
  return adminAction(async (actor, t) => {
    const res = await createResetLink(actor, str(fd, "userId"));
    return { message: t("admin.accounts.linkReady"), data: { url: res.resetUrl, note: t("admin.accounts.resetLink.result", { name: str(fd, "name") }) } };
  });
}

export async function deactivateAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await deactivateUser(actor, str(fd, "userId"));
    return { message: t("toast.accountDeactivated") };
  });
}

export async function reactivateAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await reactivateUser(actor, str(fd, "userId"));
    return { message: t("toast.accountReactivated") };
  });
}
