/**
 * Server-side glue for the admin Server Actions: requires an admin, runs the service call, translates
 * errors (AppError → message + per-field texts) and revalidates every /beheer page.
 * Not a "use server" module itself: actions.ts files import these helpers.
 */
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/result";
import { getT, type Translator } from "@/i18n";
import { AppError, toActionError, type Actor } from "@/server";
import { parseEuroToCents } from "@/server/rules";
import { requireUser } from "@/server/session";

export async function adminAction<T = undefined>(
  work: (actor: Actor, t: Translator) => Promise<{ message?: string; data?: T } | void>,
): Promise<ActionResult<T>> {
  const actor = await requireUser("admin");
  const t = await getT();
  try {
    const res = (await work(actor, t)) || {};
    revalidatePath("/beheer", "layout");
    return { ok: true, at: Date.now(), message: res.message, data: res.data };
  } catch (e) {
    const err = toActionError(e);
    const fields: Record<string, string> = {};
    for (const [k, key] of Object.entries(err.fields ?? {})) fields[k] = t(key, err.params);
    // A stale page after a conflict: refresh so the newest state shows (copy error.conflict says so).
    if (err.code === "conflict" || err.code === "rule") revalidatePath("/beheer", "layout");
    return { ok: false, at: Date.now(), code: err.code, message: t(err.messageKey, err.params), fields };
  }
}

/* ---------- FormData readers ---------- */

export const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};

export const optStr = (fd: FormData, key: string): string | undefined => {
  const v = str(fd, key);
  return v === "" ? undefined : v;
};

export const bool = (fd: FormData, key: string): boolean => {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
};

/** "42,50" → 4250; empty → null; invalid → validation error on that field. */
export function cents(fd: FormData, key: string, errorKey = "form.opdracht.error.rate"): number | null {
  const raw = str(fd, key);
  if (!raw) return null;
  const c = parseEuroToCents(raw);
  if (c === null) throw new AppError("validation", "errors.validation", { fields: { [key]: errorKey } });
  return c;
}

/** Date input ("YYYY-MM-DD") → ISO instant at noon UTC (a day-precision check date), or null when empty. */
export function dateField(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new AppError("validation", "errors.validation", { fields: { [key]: "errors.field.date" } });
  return `${v}T12:00:00.000Z`;
}
