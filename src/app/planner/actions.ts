"use server";

import { revalidatePath } from "next/cache";
import { euroToCents } from "@/components/planner/format";
import { toActionError, type ActionError } from "@/server/errors";
import { approveHours, cancelShift, createShifts, returnHours, updateShift } from "@/server/services";
import { requireUser } from "@/server/session";

export type CreateResult = { ok: true; date: string; count: number; firstId: string; rateNote: boolean } | ActionError;
export type UpdateResult = { ok: true; id: string; rateNote: boolean } | ActionError;
export type SimpleResult = { ok: true } | ActionError;

function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

/** Reads the opdracht form. Returns an ActionError for an unreadable rate (before the service runs). */
function readForm(fd: FormData) {
  const rate = euroToCents(str(fd, "rate"));
  if (rate !== null && Number.isNaN(rate)) {
    return { error: { ok: false, code: "validation", messageKey: "errors.validation", fields: { rateCents: "form.opdracht.error.rate" } } as ActionError };
  }
  return {
    data: {
      departmentId: str(fd, "departmentId"),
      date: str(fd, "date"),
      start: str(fd, "start"),
      end: str(fd, "end"),
      breakMin: Number(str(fd, "breakMin") || 0),
      function: str(fd, "function") as never,
      rateCents: rate,
      urgent: fd.get("urgent") === "on",
      notes: str(fd, "notes"),
    },
  };
}

/** "Opdracht plaatsen": 1-10 identical opdrachten for the planner's own institution. */
export async function createOpdrachtAction(fd: FormData): Promise<CreateResult> {
  const actor = await requireUser("planner");
  const read = readForm(fd);
  if (read.error) return read.error;
  try {
    const res = await createShifts(actor, {
      ...read.data,
      institutionId: actor.institutionId ?? "",
      count: Number(str(fd, "count") || 1),
    });
    revalidatePath("/planner");
    return { ok: true, date: read.data.date, count: res.shifts.length, firstId: res.shifts[0]?.id ?? "", rateNote: res.rateNote };
  } catch (e) {
    return toActionError(e);
  }
}

/** "Wijzigingen opslaan" on an own opdracht (no hours yet, not started). */
export async function updateOpdrachtAction(id: string, fd: FormData): Promise<UpdateResult> {
  const actor = await requireUser("planner");
  const read = readForm(fd);
  if (read.error) return read.error;
  try {
    const res = await updateShift(actor, id, read.data);
    revalidatePath("/planner");
    revalidatePath(`/planner/opdrachten/${id}`);
    return { ok: true, id: res.shift.id, rateNote: res.rateNote };
  } catch (e) {
    return toActionError(e);
  }
}

/** Cancel with a fixed reason (B-SEC-10). */
export async function cancelOpdrachtAction(id: string, reasonCode: string): Promise<SimpleResult> {
  const actor = await requireUser("planner");
  try {
    await cancelShift(actor, id, { reasonCode });
    revalidatePath("/planner");
    revalidatePath(`/planner/opdrachten/${id}`);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** "Akkoord" on submitted hours. */
export async function approveHoursAction(id: string): Promise<SimpleResult> {
  const actor = await requireUser("planner");
  try {
    await approveHours(actor, id);
    revalidatePath("/planner", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** "Terugsturen" with a short note about the hours. */
export async function returnHoursAction(id: string, note: string): Promise<SimpleResult> {
  const actor = await requireUser("planner");
  try {
    await returnHours(actor, id, { note });
    revalidatePath("/planner", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
