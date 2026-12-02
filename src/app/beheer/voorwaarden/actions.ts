"use server";

/** Admin Server Action: cancellation terms text (NL/EN), terms version, free-cancel hours, payment term (D7). */
import type { ActionResult } from "@/components/admin/result";
import { updateSettings } from "@/server/services";
import { adminAction, str } from "../_lib/action";

export async function updateSettingsAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await updateSettings(actor, {
      cancellationTermsNl: str(fd, "cancellationTermsNl"),
      cancellationTermsEn: str(fd, "cancellationTermsEn"),
      termsVersion: str(fd, "termsVersion"),
      freeCancelHours: str(fd, "freeCancelHours") as unknown as number,
      paymentTermDays: str(fd, "paymentTermDays") as unknown as number,
    });
    return { message: t("admin.settings.saved") };
  });
}
