/**
 * Counts for the three start pages.
 * adminOverview: admin. plannerOverview: planner (own institution) or admin with institutionId. zzpOverview: zzp (self).
 */
import type { FilterQuery } from "mongoose";
import { connectDb } from "@/lib/db";
import { Institution, Shift, User, ZzpProfile, type IShift } from "@/models";
import { assertInstitutionAccess, assertRole, requireZzpProfile, type Actor } from "../actor";
import { now } from "../clock";
import { getConfig } from "../config";
import { AppError } from "../errors";
import { oid } from "../ids";
import { addDays, bigGate, isUnavailable, todayInAmsterdam, weekDates } from "../rules";
import { expireOffers } from "./shiftGuards";
import { toShiftDTO, type ShiftDTO } from "./shiftView";

export interface AdminOverview {
  /** Action list (admin.today.action.*). */
  signupsToConfirm: number;
  urgentOpen: number;
  hoursSubmitted: number;
  toInvoice: number;
  deletionRequests: number;
  checksNeeded: number;
  openOffers: number;
  rateWarnings: number;
  /** Next 14 days per institution (admin.today.byInstitution). */
  byInstitution: { institutionId: string; name: string; open: number; signedUp: number; placed: number; hoursOpen: number }[];
}

export async function adminOverview(actor: Actor): Promise<AdminOverview> {
  assertRole(actor, "admin");
  await connectDb();
  await expireOffers();
  const t = now();
  const today = todayInAmsterdam(t);
  const cfg = getConfig();
  const future: FilterQuery<IShift> = { startsAt: { $gt: t } };
  const [signupsToConfirm, urgentOpen, hoursSubmitted, toInvoice, deletionRequests, openOffers, rateWarnings, vpk] = await Promise.all([
    Shift.countDocuments({ ...future, status: "open", signups: { $elemMatch: { status: "pending" } } }),
    Shift.countDocuments({ ...future, status: "open", urgent: true }),
    Shift.countDocuments({ status: "placed", "hours.status": "submitted" }),
    Shift.countDocuments({ status: "placed", "hours.status": "approved", "hours.invoicedAt": null }),
    User.countDocuments({ deletionRequestedAt: { $ne: null } }),
    Shift.countDocuments({ status: "offered" }),
    Shift.countDocuments({ ...future, status: { $ne: "cancelled" }, $or: [{ rateCents: { $ne: null, $lte: cfg.presumptionRateThresholdCents } }, { "placement.agreedRateCents": { $ne: null, $lte: cfg.presumptionRateThresholdCents } }] }),
    ZzpProfile.find({ functions: "verpleegkundige", anonymisedAt: null, user: { $ne: null } }, { checks: 1 }).lean(),
  ]);
  const checksNeeded = vpk.filter((p) => bigGate("verpleegkundige", p.checks, t, cfg.bigCheckMaxMonths) !== null).length;

  const to = addDays(today, 13);
  const rows = await Shift.aggregate<{ _id: unknown; open: number; signedUp: number; placed: number; hoursOpen: number }>([
    { $match: { date: { $gte: today, $lte: to }, status: { $ne: "cancelled" } } },
    {
      $group: {
        _id: "$institution",
        open: { $sum: { $cond: [{ $in: ["$status", ["open", "offered"]] }, 1, 0] } },
        signedUp: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "open"] }, { $gt: [{ $size: { $filter: { input: "$signups", cond: { $eq: ["$$this.status", "pending"] } } } }, 0] }] }, 1, 0] } },
        placed: { $sum: { $cond: [{ $eq: ["$status", "placed"] }, 1, 0] } },
        hoursOpen: { $sum: { $cond: [{ $eq: ["$hours.status", "submitted"] }, 1, 0] } },
      },
    },
  ]);
  const insts = await Institution.find({ active: true }, { name: 1 }).sort({ name: 1 }).lean();
  const byId = new Map(rows.map((r) => [String(r._id), r]));
  return {
    signupsToConfirm,
    urgentOpen,
    hoursSubmitted,
    toInvoice,
    deletionRequests,
    checksNeeded,
    openOffers,
    rateWarnings,
    byInstitution: insts.map((i) => {
      const r = byId.get(String(i._id));
      return { institutionId: String(i._id), name: i.name, open: r?.open ?? 0, signedUp: r?.signedUp ?? 0, placed: r?.placed ?? 0, hoursOpen: r?.hoursOpen ?? 0 };
    }),
  };
}

export interface PlannerOverview {
  weekStart: string;
  total: number;
  placed: number;
  signedUp: number;
  offered: number;
  open: number;
  urgentOpen: number;
  cancelled: number;
  /** Hours waiting for "Akkoord" (any week). */
  hoursToCheck: number;
}

export async function plannerOverview(actor: Actor, opts: { weekOf?: string; institutionId?: string } = {}): Promise<PlannerOverview> {
  assertRole(actor, "admin", "planner");
  const institutionId = actor.role === "planner" ? actor.institutionId! : opts.institutionId;
  if (!institutionId) throw new AppError("validation", "errors.validation", { fields: { institutionId: "errors.field.required" } });
  assertInstitutionAccess(actor, institutionId);
  await connectDb();
  await expireOffers();
  const days = weekDates(opts.weekOf && /^\d{4}-\d{2}-\d{2}$/.test(opts.weekOf) ? opts.weekOf : todayInAmsterdam(now()));
  const inst = oid(institutionId);
  const shifts = await Shift.find({ institution: inst, date: { $gte: days[0], $lte: days[6] } }, { status: 1, signups: 1, urgent: 1 }).lean();
  const live = shifts.filter((s) => s.status !== "cancelled");
  const pendingOpen = live.filter((s) => s.status === "open" && s.signups.some((x) => x.status === "pending"));
  const open = live.filter((s) => s.status === "open" && !s.signups.some((x) => x.status === "pending"));
  return {
    weekStart: days[0],
    total: live.length,
    placed: live.filter((s) => s.status === "placed").length,
    signedUp: pendingOpen.length,
    offered: live.filter((s) => s.status === "offered").length,
    open: open.length,
    urgentOpen: [...open, ...pendingOpen].filter((s) => s.urgent).length,
    cancelled: shifts.length - live.length,
    hoursToCheck: await Shift.countDocuments({ institution: inst, status: "placed", "hours.status": "submitted" }),
  };
}

export interface ZzpOverview {
  next: ShiftDTO | null;
  offers: number;
  hoursToSubmit: number;
  upcoming: number;
  pendingSignups: number;
  openMatching: number;
}

export async function zzpOverview(actor: Actor): Promise<ZzpOverview> {
  const me = oid(requireZzpProfile(actor));
  await connectDb();
  await expireOffers();
  const t = now();
  const p = await ZzpProfile.findById(me, { functions: 1, unavailable: 1 }).lean();
  const [nextDoc, offers, hoursToSubmit, upcoming, pendingSignups, open] = await Promise.all([
    Shift.findOne({ status: "placed", "placement.zzp": me, endsAt: { $gt: t } }).sort({ startsAt: 1 }).lean<IShift>(),
    Shift.countDocuments({ status: "offered", "offer.zzp": me, "offer.expiresAt": { $gt: t } }),
    Shift.countDocuments({ status: "placed", "placement.zzp": me, startsAt: { $lte: t }, $or: [{ hours: null }, { "hours.status": "returned" }] }),
    Shift.countDocuments({ status: "placed", "placement.zzp": me, startsAt: { $gt: t } }),
    Shift.countDocuments({ status: "open", startsAt: { $gt: t }, signups: { $elemMatch: { zzp: me, status: "pending" } } }),
    Shift.find({ status: "open", startsAt: { $gt: t }, function: { $in: p?.functions ?? [] }, "signups.zzp": { $ne: me } }, { date: 1 }).lean(),
  ]);
  return {
    next: nextDoc ? await toShiftDTO(actor, nextDoc) : null,
    offers,
    hoursToSubmit,
    upcoming,
    pendingSignups,
    openMatching: open.filter((s) => !isUnavailable(p?.unavailable, s.date)).length,
  };
}
