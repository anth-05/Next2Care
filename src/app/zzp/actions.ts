"use server";

/**
 * Server Actions for the zzp screens. Each one takes the signed-in zzp'er from the session, calls the
 * service (which checks role + ownership and the D4 rules) and returns `{ ok }` or an ActionError.
 */
import { revalidatePath } from "next/cache";
import { toActionError, type ActionError } from "@/server/errors";
import { parseEuroToCents } from "@/server/rules";
import {
  acceptOffer,
  cancelOwnPlacement,
  declineOffer,
  requestDeletion,
  setAvailability,
  signUp,
  submitHours,
  updateZzpProfile,
  withdrawDeletionRequest,
  withdrawSignup,
} from "@/server/services";
import { requireUser } from "@/server/session";

export type ZzpActionResult<T extends object = object> = ({ ok: true } & T) | ActionError;

async function run<T extends object>(fn: () => Promise<T>): Promise<ZzpActionResult<T>> {
  try {
    const out = await fn();
    revalidatePath("/zzp", "layout");
    return { ok: true, ...out };
  } catch (e) {
    const err = toActionError(e);
    // Someone else changed the opdracht: reload the newest state behind the message.
    if (err.code === "conflict" || err.code === "rule" || err.code === "not_found") revalidatePath("/zzp", "layout");
    return err;
  }
}

const str = (fd: FormData | undefined, k: string) => String(fd?.get(k) ?? "").trim();

/** Rate field: empty = use the default (own rate, then opdracht rate); otherwise "42,50" → cents. */
function rateFrom(fd: FormData | undefined, field: string): number | null | ActionError {
  const raw = str(fd, field);
  if (!raw) return null;
  const cents = parseEuroToCents(raw);
  if (cents === null) return { ok: false, code: "validation", messageKey: "form.opdracht.error.rate", fields: { [field]: "form.opdracht.error.rate" } };
  return cents;
}

export async function signUpAction(shiftId: string, formData?: FormData): Promise<ZzpActionResult> {
  const rate = rateFrom(formData, "rate");
  if (rate !== null && typeof rate === "object") return rate;
  return run(async () => {
    const actor = await requireUser("zzp");
    await signUp(actor, shiftId, rate === null ? {} : { rateCents: rate });
    return {};
  });
}

export async function withdrawSignupAction(shiftId: string): Promise<ZzpActionResult> {
  return run(async () => {
    await withdrawSignup(await requireUser("zzp"), shiftId);
    return {};
  });
}

export async function acceptOfferAction(shiftId: string): Promise<ZzpActionResult> {
  return run(async () => {
    await acceptOffer(await requireUser("zzp"), shiftId);
    return {};
  });
}

export async function declineOfferAction(shiftId: string): Promise<ZzpActionResult> {
  return run(async () => {
    await declineOffer(await requireUser("zzp"), shiftId);
    return {};
  });
}

export async function cancelPlacementAction(shiftId: string, formData: FormData): Promise<ZzpActionResult<{ late: boolean }>> {
  const reasonCode = str(formData, "reasonCode");
  if (!reasonCode) return { ok: false, code: "validation", messageKey: "cancel.reason.error", fields: { reasonCode: "cancel.reason.error" } };
  return run(async () => {
    const res = await cancelOwnPlacement(await requireUser("zzp"), shiftId, { reasonCode });
    return { late: res.late };
  });
}

export async function submitHoursAction(shiftId: string, formData: FormData): Promise<ZzpActionResult> {
  return run(async () => {
    await submitHours(await requireUser("zzp"), shiftId, {
      start: str(formData, "start"),
      end: str(formData, "end"),
      breakMin: Number(str(formData, "breakMin") || 0),
    });
    return {};
  });
}

export async function setAvailabilityAction(date: string, unavailable: boolean): Promise<ZzpActionResult<{ unavailable: string[] }>> {
  return run(async () => setAvailability(await requireUser("zzp"), { date, unavailable }));
}

export async function updateProfileAction(formData: FormData): Promise<ZzpActionResult> {
  const rate = rateFrom(formData, "ownRate");
  if (rate !== null && typeof rate === "object") return rate;
  return run(async () => {
    const actor = await requireUser("zzp");
    // Functions are read-only here: a new function is checked by Next2Care first (copy zzp.profile.functions.hint).
    await updateZzpProfile(actor, actor.zzpProfileId ?? "", {
      name: str(formData, "name"),
      phone: str(formData, "phone"),
      kvkNumber: str(formData, "kvkNumber").replace(/\s+/g, ""),
      ownRateCents: rate,
    });
    return {};
  });
}

export async function requestDeletionAction(): Promise<ZzpActionResult<{ requestedAt: string }>> {
  return run(async () => requestDeletion(await requireUser("zzp")));
}

export async function withdrawDeletionAction(): Promise<ZzpActionResult> {
  return run(async () => {
    await withdrawDeletionRequest(await requireUser("zzp"));
    return {};
  });
}
