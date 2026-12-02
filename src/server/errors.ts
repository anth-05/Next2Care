import { ZodError } from "zod";

/**
 * Error codes the UI can branch on. `messageKey` is an i18n key (src/i18n/nl.ts) that is safe to show.
 * Never put internal details (stack, query, ids of other users) into an AppError.
 */
export type AppErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "validation"
  | "conflict"
  | "rule"
  | "rate_limited";

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly messageKey: string;
  readonly params?: Record<string, string | number>;
  /** Per-field i18n keys for form errors (validation only). */
  readonly fields?: Record<string, string>;

  constructor(
    code: AppErrorCode,
    messageKey: string,
    opts: { params?: Record<string, string | number>; fields?: Record<string, string> } = {},
  ) {
    super(messageKey);
    this.name = "AppError";
    this.code = code;
    this.messageKey = messageKey;
    this.params = opts.params;
    this.fields = opts.fields;
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;

/** Shortcuts used throughout the services. */
export const forbidden = () => new AppError("forbidden", "errors.forbidden");
export const notFound = () => new AppError("not_found", "errors.notFound");
export const ruleError = (messageKey: string, params?: Record<string, string | number>) =>
  new AppError("rule", messageKey, { params });

/** Convert a ZodError into an AppError with per-field i18n keys. */
export function fromZod(err: ZodError): AppError {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const path = issue.path.join(".") || "_";
    if (fields[path]) continue;
    fields[path] = /^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9]+)+$/.test(issue.message) ? issue.message : "errors.field.invalid";
  }
  return new AppError("validation", "errors.validation", { fields });
}

/** Serializable shape for Server Action results. */
export interface ActionError {
  ok: false;
  code: AppErrorCode | "internal";
  messageKey: string;
  params?: Record<string, string | number>;
  fields?: Record<string, string>;
}

export function toActionError(e: unknown): ActionError {
  if (e instanceof ZodError) e = fromZod(e);
  if (e instanceof AppError) {
    return { ok: false, code: e.code, messageKey: e.messageKey, params: e.params, fields: e.fields };
  }
  console.error("Unexpected error", e);
  return { ok: false, code: "internal", messageKey: "errors.internal" };
}
