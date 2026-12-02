/** Shared server-side bits for the zzp pages: settings-based terms text, today, time checks. */
import type { Locale } from "@/lib/constants";
import { format } from "@/i18n/format";
import { now } from "@/server/clock";
import { amsterdamToUtc, shiftInstants, todayInAmsterdam } from "@/server/rules";
import { getSettings, type ShiftDTO } from "@/server/services";
import type { Actor } from "@/server/actor";

export interface ZzpTerms {
  /** Cancellation terms from settings in the reader's language, {hours} filled in. */
  text: string;
  version: string;
  freeCancelHours: number;
  paymentTermDays: number;
}

export async function loadTerms(actor: Actor, locale: Locale): Promise<ZzpTerms> {
  const s = await getSettings(actor);
  const raw = locale === "en" ? s.cancellationTermsEn : s.cancellationTermsNl;
  return { text: format(raw, { hours: s.freeCancelHours }, locale), version: s.termsVersion, freeCancelHours: s.freeCancelHours, paymentTermDays: s.paymentTermDays };
}

export function today(): string {
  return todayInAmsterdam(now());
}

export function hasEnded(s: Pick<ShiftDTO, "date" | "start" | "end">): boolean {
  return shiftInstants(s.date, s.start, s.end).endsAt.getTime() <= now().getTime();
}

/** Start time is within the free-cancel window (shown as `cancel.terms.late`; the app imposes nothing). */
export function isLate(s: Pick<ShiftDTO, "date" | "start">, freeCancelHours: number): boolean {
  return amsterdamToUtc(s.date, s.start).getTime() - now().getTime() < freeCancelHours * 3_600_000;
}
