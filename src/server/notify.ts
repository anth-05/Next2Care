import type { Types } from "mongoose";
import { isMutable, NOTIFY_GROUP_OF, type CareFunction, type NotificationType } from "@/lib/constants";
import { Notification, User, ZzpProfile } from "@/models";
import type { Actor } from "./actor";
import { isUnavailable } from "./rules";

export type NotifyParams = Record<string, string | number | null | undefined>;

/**
 * Create in-app notifications for the given user ids. Skips: the actor (never notify yourself),
 * inactive users, and users who muted this type's group (unless it cannot be muted for their role). Duplicates removed.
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
  const group = NOTIFY_GROUP_OF[type];
  const recipients = users.filter(
    (u) => !group || !isMutable(type, u.role) || !(u.notifyPrefs?.muted ?? []).includes(group),
  );
  if (!recipients.length) return 0;
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined) clean[k] = String(v);
  await Notification.insertMany(
    recipients.map((u) => ({ user: u._id, type, params: clean, shift: shiftId ?? null })),
  );
  return recipients.length;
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
