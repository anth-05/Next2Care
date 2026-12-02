/**
 * Retention job (legal gate 3, retention table). All periods come from config (RETENTION_*).
 * Runs lazily at most once per 24 h (maybeRunRetention, called from the app layout) and via `npm run retention`.
 * System job: no actor; writes one audit entry with the counts.
 */
import { connectDb } from "@/lib/db";
import { AuditLog, Notification, Session, Setting, Shift, Token, User, ZzpProfile } from "@/models";
import { audit } from "../audit";
import { now } from "../clock";
import { getConfig } from "../config";
import { sendMail } from "../mail";
import { notifyUsers } from "../notify";
import { addMonths, todayInAmsterdam } from "../rules";
import { eraseUser } from "./privacy";

const DAY = 86_400_000;
const KEY = "retention";

export interface RetentionReport {
  ranAt: string;
  fiscalShiftsDeleted: number;
  shiftsWithoutHoursDeleted: number;
  signupsRemoved: number;
  availabilityPruned: number;
  notificationsDeleted: number;
  auditDeleted: number;
  tokensDeleted: number;
  sessionsDeleted: number;
  inactivityWarnings: number;
  inactiveErased: number;
  unusedInvitesErased: number;
  orphanProfilesDeleted: number;
}

function yearOf(d: Date): number {
  return Number(todayInAmsterdam(d).slice(0, 4));
}

/** Run every retention rule once. Safe to run repeatedly. */
export async function runRetention(): Promise<RetentionReport> {
  await connectDb();
  const cfg = getConfig().retention;
  const t = now();
  const today = todayInAmsterdam(t);
  const year = yearOf(t);
  const r: RetentionReport = {
    ranAt: t.toISOString(),
    fiscalShiftsDeleted: 0,
    shiftsWithoutHoursDeleted: 0,
    signupsRemoved: 0,
    availabilityPruned: 0,
    notificationsDeleted: 0,
    auditDeleted: 0,
    tokensDeleted: 0,
    sessionsDeleted: 0,
    inactivityWarnings: 0,
    inactiveErased: 0,
    unusedInvitesErased: 0,
    orphanProfilesDeleted: 0,
  };

  // 1. Opdrachten with hours: 7 years after the end of the invoice year (or the opdracht year when never invoiced).
  const fiscalCandidates = await Shift.find({ hours: { $ne: null }, date: { $lt: `${year - cfg.fiscalYears}-01-01` } }, { date: 1, "hours.invoicedAt": 1 }).lean();
  const fiscalExpired = fiscalCandidates.filter((s) => {
    const refYear = s.hours?.invoicedAt ? yearOf(s.hours.invoicedAt) : Number(s.date.slice(0, 4));
    return refYear + cfg.fiscalYears < year;
  });
  if (fiscalExpired.length) r.fiscalShiftsDeleted = (await Shift.deleteMany({ _id: { $in: fiscalExpired.map((s) => s._id) } })).deletedCount;

  // 2. Opdrachten without hours (open, cancelled, never filled): 12 months after the date.
  r.shiftsWithoutHoursDeleted = (await Shift.deleteMany({ hours: null, date: { $lt: addMonths(today, -cfg.shiftNoHoursMonths) } })).deletedCount;

  // 3. Sign-ups that were not confirmed: 3 months after the opdracht date.
  const signupCut = addMonths(today, -cfg.signupMonths);
  const withOld = await Shift.find({ date: { $lt: signupCut }, signups: { $elemMatch: { status: { $ne: "confirmed" } } } }, { signups: 1 }).lean();
  for (const s of withOld) {
    const n = s.signups.filter((x) => x.status !== "confirmed").length;
    await Shift.updateOne({ _id: s._id }, { $pull: { signups: { status: { $ne: "confirmed" } } } });
    r.signupsRemoved += n;
  }

  // 4. Availability dates: 3 months after the date.
  r.availabilityPruned = (await ZzpProfile.updateMany({ unavailable: { $lt: addMonths(today, -cfg.availabilityMonths) } }, { $pull: { unavailable: { $lt: addMonths(today, -cfg.availabilityMonths) } } })).modifiedCount;

  // 5. Notifications: 90 days.
  r.notificationsDeleted = (await Notification.deleteMany({ createdAt: { $lt: new Date(t.getTime() - cfg.notificationDays * DAY) } })).deletedCount;

  // 6. Audit log: 2 years; fiscal entries follow the 7-year rule.
  const auditCut = new Date(`${addMonths(today, -cfg.auditMonths)}T00:00:00Z`);
  r.auditDeleted = (await AuditLog.deleteMany({ fiscal: { $ne: true }, createdAt: { $lt: auditCut } })).deletedCount;
  r.auditDeleted += (await AuditLog.deleteMany({ fiscal: true, createdAt: { $lt: new Date(Date.UTC(year - cfg.fiscalYears, 0, 1)) } })).deletedCount;

  // 7. Tokens (used or expired) and expired sessions (TTL indexes do this too; this keeps it exact).
  r.tokensDeleted = (await Token.deleteMany({ $or: [{ usedAt: { $ne: null } }, { expiresAt: { $lte: t } }] })).deletedCount;
  r.sessionsDeleted = (await Session.deleteMany({ expiresAt: { $lte: t } })).deletedCount;

  // 8. Inactive accounts (not admins): warn 30 days before, erase after 24 months without login.
  const inactiveCut = new Date(`${addMonths(today, -cfg.inactiveMonths)}T00:00:00Z`);
  const warnCut = new Date(inactiveCut.getTime() + cfg.inactivityWarningDays * DAY);
  const stale = await User.find({
    role: { $ne: "admin" },
    passwordHash: { $ne: null },
    $or: [{ lastLoginAt: { $lt: warnCut } }, { lastLoginAt: null, createdAt: { $lt: warnCut } }],
  }).lean();
  for (const u of stale) {
    const last = u.lastLoginAt ?? u.createdAt;
    if (!u.inactivityWarnedAt) {
      await notifyUsers(null, [u._id], "inactivity", { days: cfg.inactivityWarningDays });
      await sendMail({ to: u.email, subject: "Next2Care Planning", text: "notify.inactivity.mail" });
      await User.updateOne({ _id: u._id }, { $set: { inactivityWarnedAt: t } });
      r.inactivityWarnings++;
    } else if (last < inactiveCut && u.inactivityWarnedAt.getTime() <= t.getTime() - cfg.inactivityWarningDays * DAY) {
      await eraseUser(null, u._id, "inactive");
      r.inactiveErased++;
    }
  }

  // 9. Invites never accepted: removed 4 weeks after the invite expired.
  const inviteCut = new Date(t.getTime() - getConfig().inviteTtlHours * 3_600_000 - cfg.unacceptedInviteWeeks * 7 * DAY);
  const unused = await User.find({ passwordHash: null, createdAt: { $lt: inviteCut } }, { _id: 1 }).lean();
  for (const u of unused) {
    if (await Token.exists({ user: u._id, type: "invite", expiresAt: { $gt: t }, usedAt: null })) continue;
    await eraseUser(null, u._id, "invite_unused");
    r.unusedInvitesErased++;
  }

  // 10. Unlinked (anonymised) profiles whose fiscal opdrachten are gone.
  const orphans = await ZzpProfile.find({ user: null }, { _id: 1 }).lean();
  for (const p of orphans) {
    const used = await Shift.exists({ $or: [{ "placement.zzp": p._id }, { "signups.zzp": p._id }, { "offer.zzp": p._id }] });
    if (!used) {
      await ZzpProfile.deleteOne({ _id: p._id });
      r.orphanProfilesDeleted++;
    }
  }

  await Setting.updateOne({ key: KEY }, { $set: { value: { lastRunAt: t, report: r } } }, { upsert: true });
  await audit(null, { action: "retention.run", entity: "system", after: r as unknown as Record<string, unknown> });
  return r;
}

/**
 * Run the retention job when the last run is more than 24 h ago. Claims the run atomically so parallel
 * requests do not run it twice. Never throws (logs instead). Call without awaiting from the layout.
 */
export async function maybeRunRetention(): Promise<RetentionReport | null> {
  try {
    await connectDb();
    const t = now();
    const cutoff = new Date(t.getTime() - DAY);
    const existing = await Setting.findOne({ key: KEY }).lean();
    const last = (existing?.value as { lastRunAt?: Date } | null)?.lastRunAt;
    if (last && new Date(last) > cutoff) return null;
    const claim = existing
      ? await Setting.findOneAndUpdate(
          { key: KEY, $or: [{ "value.lastRunAt": { $lte: cutoff } }, { "value.lastRunAt": { $exists: false } }] },
          { $set: { "value.lastRunAt": t } },
          { new: true },
        ).lean()
      : await Setting.create({ key: KEY, value: { lastRunAt: t } }).catch(() => null);
    if (!claim) return null;
    return await runRetention();
  } catch (err) {
    console.error("Retention run failed", (err as Error).message);
    return null;
  }
}
