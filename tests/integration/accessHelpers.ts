import type { Actor } from "@/server/actor";
import { listNotifications, markRead } from "@/server/services/notifications";

/** Try to mark someone else's notification read; returns how many were changed. */
export async function listMarkRead(actor: Actor, ids: string[]): Promise<number> {
  const mine = await listNotifications(actor);
  if (mine.items.some((n) => ids.includes(n.id))) throw new Error("leak: foreign notification listed");
  return markRead(actor, ids);
}
