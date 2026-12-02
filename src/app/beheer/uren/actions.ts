"use server";

/** Admin Server Actions for hours: Akkoord / Terugsturen (on behalf of the institution), invoiced / paid. */
import type { ActionResult } from "@/components/admin/result";
import { approveHours, markInvoiced, markPaid, returnHours } from "@/server/services";
import { adminAction, str } from "../_lib/action";

export async function approveHoursAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await approveHours(actor, str(fd, "shiftId"));
    return { message: t("toast.hoursApproved") };
  });
}

export async function returnHoursAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await returnHours(actor, str(fd, "shiftId"), { note: str(fd, "note") });
    return { message: t("toast.hoursReturned") };
  });
}

function ids(fd: FormData): string[] {
  return fd.getAll("shiftIds").filter((v): v is string => typeof v === "string" && /^[a-f\d]{24}$/i.test(v));
}

export async function markInvoicedAction(_prev: unknown, fd: FormData): Promise<ActionResult<{ updated: number; skipped: number }>> {
  return adminAction(async (actor, t) => {
    const res = await markInvoiced(actor, ids(fd));
    return { message: t("toast.markedInvoiced", { count: res.updated }) + (res.skipped ? ` ${t("admin.hours.skipped", { count: res.skipped })}` : ""), data: res };
  });
}

export async function markPaidAction(_prev: unknown, fd: FormData): Promise<ActionResult<{ updated: number; skipped: number }>> {
  return adminAction(async (actor, t) => {
    const res = await markPaid(actor, ids(fd));
    return { message: t("toast.markedPaid", { count: res.updated }) + (res.skipped ? ` ${t("admin.hours.skipped", { count: res.skipped })}` : ""), data: res };
  });
}
