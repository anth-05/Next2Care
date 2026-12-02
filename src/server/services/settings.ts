/**
 * App settings editable by Next2Care (D7): cancellation terms text (NL/EN), the terms version
 * (snapshotted on every placement and used for the terms acknowledgement), free-cancel hours and payment term.
 * Readable by every signed-in role; only admins can change them (audited).
 */
import { connectDb } from "@/lib/db";
import { Setting } from "@/models";
import { assertRole, type Actor } from "../actor";
import { audit } from "../audit";
import { getConfig } from "../config";
import { parse, settingsInput, type SettingsInput } from "../validation";

export interface AppSettings {
  cancellationTermsNl: string;
  cancellationTermsEn: string;
  termsVersion: string;
  freeCancelHours: number;
  paymentTermDays: number;
}

const KEY = "app";

/** Placeholder until the owner and the lawyer deliver the real text (shown as concept in the UI). */
export const DEFAULT_CANCELLATION_TERMS_NL =
  "CONCEPT: Je kunt een opdracht kosteloos annuleren tot {hours} uur voor de begintijd. Annuleer je later, dan geldt wat in je raamovereenkomst met Next2Care staat. De app legt geen boetes of gevolgen op.";
export const DEFAULT_CANCELLATION_TERMS_EN =
  "DRAFT: You can cancel an assignment free of charge up to {hours} hours before the start time. If you cancel later, your framework agreement with Next2Care applies. The app imposes no penalties or consequences.";

export function defaultSettings(): AppSettings {
  return {
    cancellationTermsNl: DEFAULT_CANCELLATION_TERMS_NL,
    cancellationTermsEn: DEFAULT_CANCELLATION_TERMS_EN,
    termsVersion: getConfig().termsVersion,
    freeCancelHours: 48,
    paymentTermDays: 14,
  };
}

/** Internal read (no actor): used by other services. */
export async function readSettings(): Promise<AppSettings> {
  await connectDb();
  const doc = await Setting.findOne({ key: KEY }).lean();
  return { ...defaultSettings(), ...((doc?.value as Partial<AppSettings> | null) ?? {}) };
}

/** Current terms version (drives the terms acknowledgement and the placement snapshot). */
export async function currentTermsVersion(): Promise<string> {
  return (await readSettings()).termsVersion;
}

/** Any signed-in role may read the settings. */
export async function getSettings(actor: Actor): Promise<AppSettings> {
  assertRole(actor, "admin", "planner", "zzp");
  return readSettings();
}

/** Admin only. Changing termsVersion asks every user to acknowledge the terms again. */
export async function updateSettings(actor: Actor, input: SettingsInput): Promise<AppSettings> {
  assertRole(actor, "admin");
  const data = parse(settingsInput, input);
  const before = await readSettings();
  const after: AppSettings = { ...before };
  for (const [k, v] of Object.entries(data)) if (v !== undefined) (after as unknown as Record<string, unknown>)[k] = v;
  await Setting.updateOne({ key: KEY }, { $set: { value: after } }, { upsert: true });
  await audit(actor, {
    action: "settings.updated",
    entity: "settings",
    before: before as unknown as Record<string, unknown>,
    after: after as unknown as Record<string, unknown>,
  });
  return after;
}
