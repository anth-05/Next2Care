/**
 * Data subject rights (B-DSR-1..4): own-data export, deletion request, admin deletion run.
 * Who may call:
 *  - exportMyData, requestDeletion, withdrawDeletionRequest: any signed-in user (self; admins cannot request).
 *  - exportUserData, listDeletionRequests, runDeletion: admin.
 * eraseUser is also used by the retention job for long-inactive accounts.
 */
import type { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { Institution, LoginAttempt, Notification, Session, Shift, Token, User, ZzpProfile, type IShift, type IUser, type IZzpProfile } from "@/models";
import { assertRole, type Actor } from "../actor";
import { audit } from "../audit";
import { now } from "../clock";
import { forbidden, notFound, ruleError } from "../errors";
import { oid } from "../ids";
import { sendMail } from "../mail";
import { adminIds, notifyUsers } from "../notify";
import { workedMinutes } from "../rules";
import { staffIds } from "./shiftGuards";

const iso = (d?: Date | null) => (d ? new Date(d).toISOString() : null);

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

function shiftExport(s: IShift, me: string | null) {
  const mineSignup = me ? s.signups.find((x) => String(x.zzp) === me) : undefined;
  return {
    id: String(s._id),
    date: s.date,
    start: s.start,
    end: s.end,
    breakMin: s.breakMin,
    function: s.function,
    department: s.departmentName,
    status: s.status,
    rateCents: s.rateCents ?? null,
    mySignup: mineSignup ? { status: mineSignup.status, rateCents: mineSignup.rateCents ?? null, at: iso(mineSignup.at) } : null,
    placement: s.placement && (!me || String(s.placement.zzp) === me) ? { agreedRateCents: s.placement.agreedRateCents ?? null, at: iso(s.placement.at), via: s.placement.via, termsVersion: s.placement.termsVersion ?? null } : null,
    hours:
      s.hours && (!me || String(s.placement?.zzp) === me)
        ? { start: s.hours.start, end: s.hours.end, breakMin: s.hours.breakMin, workedMinutes: workedMinutes(s.hours.start, s.hours.end, s.hours.breakMin), status: s.hours.status, returnNote: s.hours.returnNote ?? null, submittedAt: iso(s.hours.submittedAt), invoicedAt: iso(s.hours.invoicedAt), paidAt: iso(s.hours.paidAt) }
        : null,
    cancel: s.cancel ? { reasonCode: s.cancel.reasonCode, at: iso(s.cancel.at) } : null,
  };
}

async function buildExport(user: IUser) {
  const profile = user.zzpProfile ? await ZzpProfile.findById(user.zzpProfile).lean<IZzpProfile>() : null;
  const inst = user.institution ? await Institution.findById(user.institution, { name: 1 }).lean() : null;
  const notifications = await Notification.find({ user: user._id }).sort({ createdAt: -1 }).lean();
  let shifts: IShift[] = [];
  if (profile) {
    const z = profile._id;
    shifts = await Shift.find({ $or: [{ "placement.zzp": z }, { "offer.zzp": z }, { "signups.zzp": z }] }).sort({ date: 1 }).lean<IShift[]>();
  } else if (user.role === "planner") {
    shifts = await Shift.find({ createdBy: user._id }).sort({ date: 1 }).lean<IShift[]>();
  }
  const instNames = new Map(
    (await Institution.find({ _id: { $in: [...new Set(shifts.map((s) => String(s.institution)))] } }, { name: 1 }).lean()).map((i) => [String(i._id), i.name]),
  );
  const me = profile ? String(profile._id) : null;
  return {
    format: "next2care-export-v1",
    exportedAt: now().toISOString(),
    account: {
      name: user.name,
      email: user.email,
      role: user.role,
      lang: user.lang,
      active: user.active,
      institution: inst?.name ?? null,
      createdAt: iso(user.createdAt),
      lastLoginAt: iso(user.lastLoginAt),
      termsAcceptedVersion: user.termsAcceptedVersion ?? null,
      termsAcceptedAt: iso(user.termsAcceptedAt),
      notifyPrefs: user.notifyPrefs ?? { muted: [] },
      deletionRequestedAt: iso(user.deletionRequestedAt),
    },
    zzpProfile: profile
      ? {
          name: profile.name,
          functions: profile.functions,
          ownRateCents: profile.ownRateCents ?? null,
          kvkNumber: profile.kvkNumber,
          phone: profile.phone,
          unavailable: profile.unavailable,
          checks: {
            bigNumber: profile.checks?.bigNumber ?? null,
            bigResult: profile.checks?.bigResult ?? null,
            bigCheckedAt: iso(profile.checks?.bigCheckedAt),
            vogSeenAt: iso(profile.checks?.vogSeenAt),
            vogIssueDate: profile.checks?.vogIssueDate ?? null,
            kvkCheckedAt: iso(profile.checks?.kvkCheckedAt),
            wtzaCheckedAt: iso(profile.checks?.wtzaCheckedAt),
            diplomaCheckedAt: iso(profile.checks?.diplomaCheckedAt),
          },
        }
      : null,
    opdrachten: shifts.map((s) => ({ ...shiftExport(s, me), institution: instNames.get(String(s.institution)) ?? "" })),
    notifications: notifications.map((n) => ({
      type: n.type,
      params: n.params instanceof Map ? Object.fromEntries(n.params) : n.params,
      createdAt: iso(n.createdAt),
      readAt: iso(n.readAt),
    })),
  };
}

export type DataExport = Awaited<ReturnType<typeof buildExport>>;

/** "Mijn gegevens downloaden" (B-DSR-2). Audited. */
export async function exportMyData(actor: Actor): Promise<DataExport> {
  await connectDb();
  const user = await User.findById(oid(actor.id)).lean<IUser>();
  if (!user) throw forbidden();
  const data = await buildExport(user);
  await audit(actor, { action: "privacy.export_self", entity: "user", entityId: user._id });
  return data;
}

/** Admin: export a user's data (e.g. before running a deletion). Audited. */
export async function exportUserData(actor: Actor, userId: string): Promise<DataExport> {
  assertRole(actor, "admin");
  await connectDb();
  const user = await User.findById(oid(userId)).lean<IUser>();
  if (!user) throw notFound();
  const data = await buildExport(user);
  await audit(actor, { action: "privacy.export_user", entity: "user", entityId: user._id });
  return data;
}

/* ------------------------------------------------------------------ */
/* Deletion request                                                    */
/* ------------------------------------------------------------------ */

/** "Account verwijderen aanvragen" (B-DSR-3): creates an admin task. Idempotent. */
export async function requestDeletion(actor: Actor): Promise<{ requestedAt: string }> {
  if (actor.role === "admin") throw ruleError("errors.deletion.admin");
  await connectDb();
  const u = await User.findById(oid(actor.id), { deletionRequestedAt: 1, zzpProfile: 1 }).lean();
  if (!u) throw forbidden();
  if (u.deletionRequestedAt) return { requestedAt: u.deletionRequestedAt.toISOString() };
  const t = now();
  await User.updateOne({ _id: u._id }, { $set: { deletionRequestedAt: t } });
  if (u.zzpProfile) await ZzpProfile.updateOne({ _id: u.zzpProfile }, { $set: { deletionRequestedAt: t } });
  await audit(actor, { action: "privacy.deletion_requested", entity: "user", entityId: u._id, after: { deletionRequestedAt: t } });
  await notifyUsers(actor, await adminIds(), "deletionRequest", {});
  return { requestedAt: t.toISOString() };
}

export async function withdrawDeletionRequest(actor: Actor): Promise<void> {
  await connectDb();
  const u = await User.findById(oid(actor.id), { deletionRequestedAt: 1, zzpProfile: 1 }).lean();
  if (!u?.deletionRequestedAt) return;
  await User.updateOne({ _id: u._id }, { $set: { deletionRequestedAt: null } });
  if (u.zzpProfile) await ZzpProfile.updateOne({ _id: u.zzpProfile }, { $set: { deletionRequestedAt: null } });
  await audit(actor, { action: "privacy.deletion_withdrawn", entity: "user", entityId: u._id });
}

export interface DeletionRequestDTO {
  userId: string;
  name: string;
  email: string;
  role: IUser["role"];
  requestedAt: string;
  /** Opdrachten with hours: kept for the fiscal period, unlinked from the login (admin.deletions.keep). */
  fiscalOpdrachten: number;
}

export async function listDeletionRequests(actor: Actor): Promise<DeletionRequestDTO[]> {
  assertRole(actor, "admin");
  await connectDb();
  const users = await User.find({ deletionRequestedAt: { $ne: null } }).sort({ deletionRequestedAt: 1 }).lean<IUser[]>();
  const out: DeletionRequestDTO[] = [];
  for (const u of users) {
    const fiscal = u.zzpProfile ? await Shift.countDocuments({ "placement.zzp": u.zzpProfile, hours: { $ne: null } }) : 0;
    out.push({ userId: String(u._id), name: u.name, email: u.email, role: u.role, requestedAt: u.deletionRequestedAt!.toISOString(), fiscalOpdrachten: fiscal });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Erase                                                               */
/* ------------------------------------------------------------------ */

/**
 * Erase an account per the retention rules: login, sessions, tokens, notifications, availability,
 * checks and contact details go; opdrachten with hours keep only name + KvK on an unlinked profile
 * (7-year fiscal rule). Future placements and offers return to open and staff are told.
 */
export async function eraseUser(actor: Actor | null, userId: Types.ObjectId | string, reason: "request" | "inactive" | "invite_unused"): Promise<{ fiscalKept: number }> {
  await connectDb();
  const user = await User.findById(oid(String(userId))).lean<IUser>();
  if (!user) throw notFound();
  let fiscalKept = 0;
  const t = now();

  if (user.zzpProfile) {
    const z = user.zzpProfile as Types.ObjectId;
    fiscalKept = await Shift.countDocuments({ "placement.zzp": z, hours: { $ne: null } });
    const placed = await Shift.find({ status: "placed", "placement.zzp": z, hours: null }).lean<IShift[]>();
    for (const s of placed) {
      await Shift.updateOne({ _id: s._id, hours: null }, { $set: { status: "open", placement: null } });
      if (s.startsAt > t) await notifyUsers(actor, await staffIds(s.institution), "changed", { date: s.date }, s._id);
    }
    await Shift.updateMany({ status: "offered", "offer.zzp": z }, { $set: { status: "open", offer: null } });
    await Shift.updateMany({ "signups.zzp": z, hours: null }, { $pull: { signups: { zzp: z } } });
    await Shift.updateMany({ "signups.zzp": z, "placement.zzp": { $ne: z } }, { $pull: { signups: { zzp: z } } });
    if (fiscalKept > 0) {
      await ZzpProfile.updateOne(
        { _id: z },
        { $set: { user: null, phone: "", unavailable: [], checks: {}, ownRateCents: null, functions: [], anonymisedAt: t, deletionRequestedAt: null } },
      );
    } else {
      await ZzpProfile.deleteOne({ _id: z });
    }
  }

  await sendMail({ to: user.email, subject: "Next2Care Planning", text: "notify.deletionDone.mail" });
  await Promise.all([
    Session.deleteMany({ user: user._id }),
    Token.deleteMany({ user: user._id }),
    Notification.deleteMany({ user: user._id }),
    LoginAttempt.deleteOne({ email: user.email }),
  ]);
  await User.deleteOne({ _id: user._id });
  await audit(actor, { action: "privacy.user_erased", entity: "user", entityId: user._id, before: { role: user.role }, after: { reason, fiscalKept } });
  return { fiscalKept };
}

/** Admin: run the deletion for a request (or any non-admin account). Not for yourself. */
export async function runDeletion(actor: Actor, userId: string): Promise<{ fiscalKept: number }> {
  assertRole(actor, "admin");
  if (userId === actor.id) throw ruleError("admin.accounts.self");
  await connectDb();
  const u = await User.findById(oid(userId), { role: 1 }).lean();
  if (!u) throw notFound();
  if (u.role === "admin") throw ruleError("errors.deletion.admin");
  return eraseUser(actor, userId, "request");
}
