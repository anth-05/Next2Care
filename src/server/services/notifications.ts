/**
 * In-app notifications ("meldingen"). Every user reads and marks only their own.
 * Text is rendered by the UI from `notify.<type>` with `params` in the reader's language.
 */
import type { NotificationType } from "@/lib/constants";
import { connectDb } from "@/lib/db";
import { Notification } from "@/models";
import type { Actor } from "../actor";
import { now } from "../clock";
import { oid } from "../ids";
import { parse, z, zId } from "../validation";

export interface NotificationDTO {
  id: string;
  type: NotificationType;
  params: Record<string, string>;
  shiftId: string | null;
  read: boolean;
  createdAt: string;
}

export async function listNotifications(actor: Actor, opts: { limit?: number; unreadOnly?: boolean } = {}): Promise<{ items: NotificationDTO[]; unread: number }> {
  await connectDb();
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const filter: Record<string, unknown> = { user: oid(actor.id) };
  if (opts.unreadOnly) filter.readAt = null;
  const [items, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
    Notification.countDocuments({ user: oid(actor.id), readAt: null }),
  ]);
  return {
    unread,
    items: items.map((n) => ({
      id: String(n._id),
      type: n.type,
      params: (n.params instanceof Map ? Object.fromEntries(n.params) : n.params) as Record<string, string>,
      shiftId: n.shift ? String(n.shift) : null,
      read: Boolean(n.readAt),
      createdAt: new Date(n.createdAt).toISOString(),
    })),
  };
}

export async function unreadCount(actor: Actor): Promise<number> {
  await connectDb();
  return Notification.countDocuments({ user: oid(actor.id), readAt: null });
}

/** Mark some of your own notifications as read (ids of other users are ignored). */
export async function markRead(actor: Actor, ids: string[]): Promise<number> {
  const list = parse(z.array(zId).max(200), ids);
  await connectDb();
  const res = await Notification.updateMany({ _id: { $in: list.map((i) => oid(i)) }, user: oid(actor.id), readAt: null }, { $set: { readAt: now() } });
  return res.modifiedCount;
}

export async function markAllRead(actor: Actor): Promise<number> {
  await connectDb();
  const res = await Notification.updateMany({ user: oid(actor.id), readAt: null }, { $set: { readAt: now() } });
  return res.modifiedCount;
}
