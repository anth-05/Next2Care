import type { Translator } from "./messages";

/** Error keys any form may receive from the services, translated for a client component. */
export const COMMON_ERROR_KEYS = [
  "errors.internal",
  "errors.validation",
  "errors.forbidden",
  "errors.notFound",
  "errors.field.required",
  "errors.field.invalid",
  "errors.field.email",
  "errors.field.tooLong",
  "error.conflict",
  "error.session",
] as const;

/** Build a { key: text } map for client components (they do not load the dictionaries). */
export function pickMessages(t: Translator, keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of [...COMMON_ERROR_KEYS, ...keys]) out[k] = t(k);
  return out;
}
