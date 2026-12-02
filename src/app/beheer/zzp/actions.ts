"use server";

/** Admin Server Actions for zzp profiles: profile fields and checks (B-CHK-1..3, dates + who, no documents). */
import type { ActionResult } from "@/components/admin/result";
import { isoDay } from "@/components/admin/format";
import { FUNCTIONS, type BigResult, type CareFunction } from "@/lib/constants";
import { getZzpProfile, updateZzpChecks, updateZzpProfile } from "@/server/services";
import { adminAction, cents, dateField, str } from "../_lib/action";

export async function updateZzpProfileAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    const functions = fd.getAll("functions").filter((v): v is CareFunction => typeof v === "string" && (FUNCTIONS as readonly string[]).includes(v));
    await updateZzpProfile(actor, str(fd, "id"), {
      name: str(fd, "name"),
      phone: str(fd, "phone"),
      kvkNumber: str(fd, "kvkNumber"),
      ownRateCents: cents(fd, "ownRateCents"),
      functions,
    });
    return { message: t("admin.zzp.saved") };
  });
}

/** Sends only the check fields that changed, so saving the VOG does not re-stamp the BIG checker. */
export async function updateZzpChecksAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    const id = str(fd, "id");
    const cur = (await getZzpProfile(actor, id)).checks;
    const day = (v: string | null) => (v ? isoDay(v) : "");
    const input: Record<string, string | null> = {};
    const bigNumber = str(fd, "bigNumber");
    if (bigNumber !== (cur.bigNumber ?? "")) input.bigNumber = bigNumber || null;
    const bigResult = str(fd, "bigResult");
    if (bigResult !== (cur.bigResult ?? "")) input.bigResult = bigResult || null;
    for (const k of ["bigCheckedAt", "vogSeenAt", "kvkCheckedAt", "wtzaCheckedAt", "diplomaCheckedAt"] as const) {
      const v = str(fd, k);
      if (v !== day(cur[k])) input[k] = dateField(fd, k);
    }
    const vogIssueDate = str(fd, "vogIssueDate");
    if (vogIssueDate !== (cur.vogIssueDate ?? "")) input.vogIssueDate = vogIssueDate || null;
    if (Object.keys(input).length) {
      await updateZzpChecks(actor, id, { ...input, bigResult: input.bigResult as BigResult | null | undefined });
    }
    return { message: t("admin.zzp.checks.saved") };
  });
}
