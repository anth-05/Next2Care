import type { Types } from "mongoose";
import { isMutable, NOTIFY_GROUP_OF, type CareFunction, type NotificationType } from "@/lib/constants";
import { Notification, User, ZzpProfile } from "@/models";
import type { Actor } from "./actor";
import { now } from "./clock";
import { isUnavailable } from "./rules";

export type NotifyParams = Record<string, string | number | null | undefined>;

/**
 * Create in-app notifications for the given user ids. Skips the actor (never notify yourself) and inactive
 * users. Users who muted this type's group still get the notification in /meldingen, but it is stored as
 * already read, so it does not count in the bell badge (copy: "Je ziet ze altijd nog bij Meldingen").
 * Types that cannot be muted for a role always arrive unread. Duplicates removed.
 */
export async function notifyUsers(
  actor: Actor | null,
  userIds: readonly (string | Types.ObjectId | null | undefined)[],
  type: NotificationType,
  params: NotifyParams,
  shiftId?: Types.ObjectId | string | null,
): Promise<number> {
  const ids = [...new Set(userIds.filter(Boolean).map(String))].filter((id) => !actor || id !== actor.id);
  if (!ids.length) return 0;
  const users = await User.find({ _id: { $in: ids }, active: true }, { _id: 1, role: 1, notifyPrefs: 1 }).lean();
  if (!users.length) return 0;
  const group = NOTIFY_GROUP_OF[type];
  const isMuted = (u: (typeof users)[number]) =>
    Boolean(group) && isMutable(type, u.role) && (u.notifyPrefs?.muted ?? []).includes(group!);
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined) clean[k] = String(v);
  const at = now();
  await Notification.insertMany(
    users.map((u) => ({ user: u._id, type, params: clean, shift: shiftId ?? null, readAt: isMuted(u) ? at : null })),
  );
  return users.length;
}

export async function adminIds(): Promise<string[]> {
  const admins = await User.find({ role: "admin", active: true }, { _id: 1 }).lean();
  return admins.map((a) => String(a._id));
}

export async function plannerIds(institutionId: Types.ObjectId | string): Promise<string[]> {
  const planners = await User.find({ role: "planner", active: true, institution: institutionId }, { _id: 1 }).lean();
  return planners.map((p) => String(p._id));
}

/** Login user ids for zzp profile ids. */
export async function zzpUserIds(profileIds: readonly (Types.ObjectId | string | null | undefined)[]): Promise<string[]> {
  const ids = profileIds.filter(Boolean).map(String);
  if (!ids.length) return [];
  const users = await User.find({ role: "zzp", active: true, zzpProfile: { $in: ids } }, { _id: 1 }).lean();
  return users.map((u) => String(u._id));
}

/** Zzp'ers whose functions match and who did not mark the date unavailable. */
export async function matchingZzpUserIds(fn: CareFunction, date: string, exclude: string[] = []): Promise<string[]> {
  const profiles = await ZzpProfile.find({ functions: fn, user: { $ne: null }, anonymisedAt: null }, { _id: 1, unavailable: 1 }).lean();
  const ok = profiles.filter((p) => !isUnavailable(p.unavailable, date) && !exclude.includes(String(p._id)));
  return zzpUserIds(ok.map((p) => p._id));
}
