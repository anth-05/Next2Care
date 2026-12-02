"use server";

/**
 * Admin Server Actions for opdrachten: create / edit / cancel on behalf of an institution,
 * "Plaatsing bevestigen", "Niet plaatsen", "Aanbieden", offer withdrawal and unplacing.
 * The services validate (zod), check role + ownership and enforce the D4 rules.
 */
import { dayShort, firstName } from "@/components/admin/format";
import type { ActionResult } from "@/components/admin/result";
import { getLocale } from "@/i18n";
import type { CareFunction } from "@/lib/constants";
import {
  cancelShift,
  confirmPlacement,
  createShifts,
  declineSignup,
  offerShift,
  unplace,
  updateShift,
  withdrawOffer,
} from "@/server/services";
import { adminAction, bool, cents, optStr, str } from "../_lib/action";

function shiftFields(fd: FormData) {
  return {
    departmentId: str(fd, "departmentId"),
    date: str(fd, "date"),
    start: str(fd, "start"),
    end: str(fd, "end"),
    breakMin: Number(str(fd, "breakMin") || 0),
    function: str(fd, "function") as CareFunction,
    rateCents: cents(fd, "rateCents"),
    urgent: bool(fd, "urgent"),
    notes: str(fd, "notes"),
  };
}

export async function createOpdrachtAction(_prev: unknown, fd: FormData): Promise<ActionResult<{ ids: string[]; date: string; rateWarning: boolean }>> {
  const locale = await getLocale();
  return adminAction(async (actor, t) => {
    const res = await createShifts(actor, { ...shiftFields(fd), institutionId: str(fd, "institutionId"), count: Number(str(fd, "count") || 1) });
    const date = res.shifts[0]?.date ?? str(fd, "date");
    return {
      message: t("toast.opdrachtPosted", { date: dayShort(date, locale) }),
      data: { ids: res.shifts.map((s) => s.id), date, rateWarning: res.rateWarning },
    };
  });
}

export async function updateOpdrachtAction(_prev: unknown, fd: FormData): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (actor, t) => {
    const id = str(fd, "id");
    const res = await updateShift(actor, id, shiftFields(fd));
    return { message: t("toast.opdrachtSaved"), data: { id: res.shift.id } };
  });
}

export async function cancelOpdrachtAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await cancelShift(actor, str(fd, "id"), { reasonCode: str(fd, "reasonCode") });
    return { message: t("cancel.done") };
  });
}

export async function confirmPlacementAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await confirmPlacement(actor, str(fd, "shiftId"), str(fd, "zzpProfileId"));
    return { message: t("toast.placementConfirmed") };
  });
}

export async function declineSignupAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await declineSignup(actor, str(fd, "shiftId"), str(fd, "zzpProfileId"), { reasonCode: str(fd, "reasonCode") });
    return { message: t("toast.signupDeclined") };
  });
}

export async function offerAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    const validHours = optStr(fd, "validHours");
    const res = await offerShift(actor, str(fd, "shiftId"), {
      zzpProfileId: str(fd, "zzpProfileId"),
      rateCents: cents(fd, "rateCents"),
      validHours: validHours ? Number(validHours) : undefined,
    });
    return { message: t("toast.offered", { firstName: firstName(res.shift.offer?.name ?? "") }) };
  });
}

export async function withdrawOfferAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await withdrawOffer(actor, str(fd, "shiftId"));
    return { message: t("toast.offerWithdrawn") };
  });
}

export async function unplaceAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await unplace(actor, str(fd, "shiftId"));
    return { message: t("admin.detail.unplaced") };
  });
}
