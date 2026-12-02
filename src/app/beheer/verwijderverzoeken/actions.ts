"use server";

/** Admin Server Action: run a deletion request (B-DSR-3/4). Irreversible; the page asks for explicit confirmation. */
import type { ActionResult } from "@/components/admin/result";
import { AppError, runDeletion } from "@/server";
import { adminAction, str } from "../_lib/action";

export async function runDeletionAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    if (str(fd, "confirm") !== "on") throw new AppError("validation", "admin.deletions.confirm.error", { fields: { confirm: "admin.deletions.confirm.error" } });
    await runDeletion(actor, str(fd, "userId"));
    return { message: t("admin.deletions.done") };
  });
}
