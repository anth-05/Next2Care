"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toActionError, type ActionError } from "@/server/errors";
import { markAllRead, markRead } from "@/server/services";
import { getCurrentUser } from "@/server/session";

export type ReadResult = { ok: true; count: number } | ActionError;

/** Mark some of the signed-in user's own notifications as read (bell opened). */
export async function markReadAction(ids: string[]): Promise<ReadResult> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, code: "unauthenticated", messageKey: "error.session" };
  try {
    const count = await markRead(actor, ids.slice(0, 200));
    revalidatePath("/meldingen");
    return { ok: true, count };
  } catch (e) {
    return toActionError(e);
  }
}

/** "Alles als gelezen markeren". */
export async function markAllReadAction(): Promise<ReadResult> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, code: "unauthenticated", messageKey: "error.session" };
  try {
    const count = await markAllRead(actor);
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch (e) {
    return toActionError(e);
  }
}

/** Open one notification: mark it read and go to its target (only same-site paths). */
export async function openNotificationAction(formData: FormData): Promise<void> {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  const id = String(formData.get("id") ?? "");
  const href = String(formData.get("href") ?? "/");
  if (/^[a-f\d]{24}$/i.test(id)) await markRead(actor, [id]).catch(() => 0);
  redirect(href.startsWith("/") && !href.startsWith("//") ? href : "/");
}
