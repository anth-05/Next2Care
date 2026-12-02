/**
 * Turns shift documents into role-shaped DTOs. Each role sees only what it may see:
 * - zzp: own sign-up/offer/placement only, department arrival info only once offered/placed to them.
 * - planner: own institution; zzp names, "BIG gecontroleerd op" date (never details), worked-here-before badge.
 * - admin: everything, plus the rate warning (B-DBA-7).
 */
import type { Types } from "mongoose";
import { BIG_REQUIRED_FUNCTIONS, type CancelReason, type CareFunction, type DisplayStatus, type HoursStatus, type ShiftStatus, type SignupStatus } from "@/lib/constants";
import { Institution, Shift, ZzpProfile, type IInstitution, type IShift, type IZzpProfile } from "@/models";
import type { Actor } from "../actor";
import { now } from "../clock";
import { getConfig } from "../config";
import { bigGate, canCancel, deriveStatus, hasStarted, isOvernight, rateWarning, workedMinutes } from "../rules";

export type BigState = "ok" | "restriction" | "missing" | "expired" | "notNeeded";

export interface ZzpRef {
  zzpProfileId: string;
  name: string;
  /** Planner/admin: date of the BIG check when the result is "registered" (ISO), else null. Never details. */
  bigCheckedAt: string | null;
  /** Planner/admin: number of earlier completed opdrachten at this institution (badge "Eerder hier gewerkt"). */
  workedHereCount: number;
  workedHereBefore: boolean;
  /** Admin only (null otherwise): check chips for the sign-up review. */
  adminChecks: { big: BigState; bigResult: string | null; vogSeenAt: string | null; kvkCheckedAt: string | null } | null;
}

export interface SignupDTO extends ZzpRef {
  status: SignupStatus;
  rateCents: number | null;
  at: string;
}

export interface DepartmentInfoDTO {
  address: string;
  arrivalInfo: string;
  contactName: string;
  contactPhone: string;
}

export interface ShiftDTO {
  id: string;
  institutionId: string;
  institutionName: string;
  departmentId: string;
  departmentName: string;
  /** Arrival details; for a zzp'er only once the opdracht is offered to or placed with them. */
  departmentInfo: DepartmentInfoDTO | null;
  /**
   * Department address (street + city), for everyone who may see the opdracht: the zzp strip shows
   * address + "Route" before sign-up (ui-spec 3.3, D7). Contact and arrival info stay in departmentInfo.
   */
  address?: string | null;
  date: string;
  start: string;
  end: string;
  breakMin: number;
  overnight: boolean;
  workedMinutes: number;
  function: CareFunction;
  rateCents: number | null;
  /** Admin only: rate at or below the presumption threshold. Always false for other roles. */
  rateWarning: boolean;
  urgent: boolean;
  notes: string;
  status: ShiftStatus;
  displayStatus: DisplayStatus;
  started: boolean;
  canCancel: boolean;
  /** Admin/planner: all sign-ups. Zzp: empty (see mySignup). */
  signups: SignupDTO[];
  mySignup: { status: SignupStatus; rateCents: number | null; at: string } | null;
  offer: (ZzpRef & { rateCents: number | null; at: string; expiresAt: string; expired: boolean }) | null;
  placement: (ZzpRef & { agreedRateCents: number | null; at: string; via: "signup" | "offer"; termsVersion: string | null }) | null;
  hours: {
    start: string;
    end: string;
    breakMin: number;
    workedMinutes: number;
    status: HoursStatus;
    returnNote: string | null;
    submittedAt: string;
    decidedAt: string | null;
    invoicedAt: string | null;
    paidAt: string | null;
  } | null;
  cancel: { reasonCode: CancelReason; at: string } | null;
  createdAt: string;
  updatedAt: string;
}

type LeanShift = IShift;
const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);

interface ViewContext {
  institutions: Map<string, IInstitution>;
  zzps: Map<string, IZzpProfile>;
  workedBefore: Map<string, number>; // `${institutionId}:${zzpId}` → count
}

/** Load the related institutions, zzp profiles and history needed to render these shifts. */
async function loadContext(actor: Actor, shifts: LeanShift[]): Promise<ViewContext> {
  const instIds = [...new Set(shifts.map((s) => String(s.institution)))];
  const zzpIds = new Set<string>();
  for (const s of shifts) {
    if (actor.role !== "zzp") s.signups.forEach((x) => zzpIds.add(String(x.zzp)));
    if (s.offer) zzpIds.add(String(s.offer.zzp));
    if (s.placement) zzpIds.add(String(s.placement.zzp));
  }
  const [insts, zzps] = await Promise.all([
    Institution.find({ _id: { $in: instIds } }).lean(),
    zzpIds.size ? ZzpProfile.find({ _id: { $in: [...zzpIds] } }, { name: 1, checks: 1, functions: 1 }).lean() : Promise.resolve([]),
  ]);
  const workedBefore = new Map<string, number>();
  if (actor.role !== "zzp" && zzpIds.size) {
    const rows = await Shift.aggregate<{ _id: { i: Types.ObjectId; z: Types.ObjectId }; n: number }>([
      {
        $match: {
          institution: { $in: insts.map((i) => i._id) },
          "placement.zzp": { $in: zzps.map((z) => z._id) },
          status: "placed",
          endsAt: { $lt: now() },
        },
      },
      { $group: { _id: { i: "$institution", z: "$placement.zzp" }, n: { $sum: 1 } } },
    ]);
    rows.forEach((r) => workedBefore.set(`${r._id.i}:${r._id.z}`, r.n));
  }
  return {
    institutions: new Map(insts.map((i) => [String(i._id), i as IInstitution])),
    zzps: new Map(zzps.map((z) => [String(z._id), z as IZzpProfile])),
    workedBefore,
  };
}

function zzpRef(ctx: ViewContext, s: LeanShift, zzpId: Types.ObjectId, actor: Actor): ZzpRef {
  const id = String(zzpId);
  const z = ctx.zzps.get(id);
  const showChecks = actor.role !== "zzp";
  const big = z?.checks?.bigResult === "registered" ? iso(z.checks.bigCheckedAt) : null;
  const count = showChecks ? (ctx.workedBefore.get(`${s.institution}:${id}`) ?? 0) : 0;
  let adminChecks: ZzpRef["adminChecks"] = null;
  if (actor.role === "admin" && z) {
    const problem = bigGate("verpleegkundige", z.checks, now(), getConfig().bigCheckMaxMonths);
    const bigState: BigState = !BIG_REQUIRED_FUNCTIONS.includes(s.function) && !z.checks?.bigResult
      ? "notNeeded"
      : problem === null
        ? "ok"
        : problem === "errors.big.expired"
          ? "expired"
          : z.checks?.bigResult === "restriction"
            ? "restriction"
            : "missing";
    adminChecks = {
      big: bigState,
      bigResult: z.checks?.bigResult ?? null,
      vogSeenAt: iso(z.checks?.vogSeenAt),
      kvkCheckedAt: iso(z.checks?.kvkCheckedAt),
    };
  }
  return {
    zzpProfileId: id,
    name: z?.name ?? "",
    bigCheckedAt: showChecks ? big : null,
    workedHereCount: count,
    workedHereBefore: count > 0,
    adminChecks,
  };
}

function toDTO(actor: Actor, s: LeanShift, ctx: ViewContext): ShiftDTO {
  const t = now();
  const inst = ctx.institutions.get(String(s.institution));
  const dept = inst?.departments.find((d) => String(d._id) === String(s.department));
  const isZzp = actor.role === "zzp";
  const me = actor.zzpProfileId;
  const mine = (id: Types.ObjectId | undefined | null) => Boolean(me && id && String(id) === me);
  const offerMine = s.offer ? mine(s.offer.zzp) : false;
  const placementMine = s.placement ? mine(s.placement.zzp) : false;
  const showDeptInfo = !isZzp || offerMine || placementMine;
  const mySignupDoc = isZzp ? s.signups.find((x) => mine(x.zzp)) : undefined;
  const showOffer = s.offer && (!isZzp || offerMine);
  const showPlacement = s.placement && (!isZzp || placementMine);

  return {
    id: String(s._id),
    institutionId: String(s.institution),
    institutionName: inst?.name ?? "",
    departmentId: String(s.department),
    departmentName: s.departmentName,
    departmentInfo:
      showDeptInfo && dept
        ? { address: dept.address, arrivalInfo: dept.arrivalInfo, contactName: dept.contactName, contactPhone: dept.contactPhone }
        : null,
    address: dept?.address || null,
    date: s.date,
    start: s.start,
    end: s.end,
    breakMin: s.breakMin,
    overnight: isOvernight(s.start, s.end),
    workedMinutes: workedMinutes(s.start, s.end, s.breakMin),
    function: s.function,
    rateCents: s.rateCents ?? null,
    rateWarning: actor.role === "admin" ? rateWarning(s.placement?.agreedRateCents ?? s.rateCents, getConfig().presumptionRateThresholdCents) : false,
    urgent: s.urgent,
    notes: s.notes,
    status: s.status,
    // A zzp'er only counts their own pending sign-up (ui-spec 2.2).
    displayStatus: deriveStatus(isZzp ? { ...s, signups: mySignupDoc ? [mySignupDoc] : [] } : s),
    started: hasStarted(s.date, s.start, t),
    canCancel: canCancel(s),
    signups: isZzp ? [] : s.signups.map((x) => ({ ...zzpRef(ctx, s, x.zzp, actor), status: x.status, rateCents: x.rateCents ?? null, at: iso(x.at)! })),
    mySignup: mySignupDoc ? { status: mySignupDoc.status, rateCents: mySignupDoc.rateCents ?? null, at: iso(mySignupDoc.at)! } : null,
    offer:
      showOffer && s.offer
        ? {
            ...zzpRef(ctx, s, s.offer.zzp, actor),
            rateCents: s.offer.rateCents ?? null,
            at: iso(s.offer.at)!,
            expiresAt: iso(s.offer.expiresAt)!,
            expired: s.offer.expiresAt.getTime() <= t.getTime(),
          }
        : null,
    placement:
      showPlacement && s.placement
        ? { ...zzpRef(ctx, s, s.placement.zzp, actor), agreedRateCents: s.placement.agreedRateCents ?? null, at: iso(s.placement.at)!, via: s.placement.via, termsVersion: s.placement.termsVersion ?? null }
        : null,
    hours:
      s.hours && (!isZzp || placementMine)
        ? {
            start: s.hours.start,
            end: s.hours.end,
            breakMin: s.hours.breakMin,
            workedMinutes: workedMinutes(s.hours.start, s.hours.end, s.hours.breakMin),
            status: s.hours.status,
            returnNote: s.hours.returnNote ?? null,
            submittedAt: iso(s.hours.submittedAt)!,
            decidedAt: iso(s.hours.decidedAt),
            invoicedAt: iso(s.hours.invoicedAt),
            paidAt: iso(s.hours.paidAt),
          }
        : null,
    cancel: s.cancel ? { reasonCode: s.cancel.reasonCode, at: iso(s.cancel.at)! } : null,
    createdAt: iso(s.createdAt)!,
    updatedAt: iso(s.updatedAt)!,
  };
}

/** Map lean shift documents to DTOs for this actor (caller has already checked access). */
export async function toShiftDTOs(actor: Actor, shifts: LeanShift[]): Promise<ShiftDTO[]> {
  if (!shifts.length) return [];
  const ctx = await loadContext(actor, shifts);
  return shifts.map((s) => toDTO(actor, s, ctx));
}

export async function toShiftDTO(actor: Actor, shift: LeanShift): Promise<ShiftDTO> {
  return (await toShiftDTOs(actor, [shift]))[0];
}
