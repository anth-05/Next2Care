/**
 * Input schemas (zod) for every service. Messages are i18n keys ("errors.field.*").
 * Server Actions can reuse these to validate FormData before calling a service.
 */
import { z } from "zod";
import { BIG_RESULTS, CANCEL_REASONS, DECLINE_REASONS, FUNCTIONS, LOCALES, NOTIFY_GROUPS, ROLES } from "@/lib/constants";
import { isValidDate, isValidMonth, parseTime } from "./rules";

const req = "errors.field.required";

export const zId = z.string({ required_error: req }).regex(/^[a-f\d]{24}$/i, "errors.field.invalid");
export const zDate = z.string({ required_error: req }).refine((v) => isValidDate(v), "errors.field.date");
export const zMonth = z.string({ required_error: req }).refine((v) => isValidMonth(v), "errors.field.month");
export const zTime = z.string({ required_error: req }).refine((v) => parseTime(v) !== null, "errors.field.time");
export const zBreak = z.coerce.number().int("errors.field.integer").min(0, "errors.field.min").max(240, "errors.field.max");
/** Money in cents, up to EUR 500.00/hour. */
export const zCents = z.coerce.number().int("errors.field.integer").min(0, "errors.field.min").max(50_000, "errors.field.max");
export const zOptCents = zCents.nullish();
export const zEmail = z.string({ required_error: req }).trim().toLowerCase().max(254, "errors.field.tooLong").email("errors.field.email");
export const zName = z.string({ required_error: req }).trim().min(1, req).max(80, "errors.field.tooLong");
const zShortText = (max: number) => z.string().trim().max(max, "errors.field.tooLong");
export const zFunction = z.enum(FUNCTIONS, { errorMap: () => ({ message: "errors.field.invalid" }) });
export const zPhone = z
  .string()
  .trim()
  .max(30, "errors.field.tooLong")
  .regex(/^[+\d][\d\s-]*$|^$/, "errors.field.phone");
export const zKvk = z.string().trim().regex(/^(\d{8})?$/, "errors.field.kvk");
export const zBigNumber = z.string().trim().regex(/^(\d{11})?$/, "errors.field.big");

/* ---------- institutions ---------- */
export const departmentInput = z.object({
  name: zName,
  address: zShortText(160).default(""),
  arrivalInfo: zShortText(300).default(""),
  contactName: zShortText(80).default(""),
  contactPhone: zPhone.default(""),
});
export type DepartmentInput = z.input<typeof departmentInput>;

export const institutionInput = z.object({
  name: zName,
  city: zShortText(60).default(""),
  maxRateCents: zOptCents,
});
export type InstitutionInput = z.input<typeof institutionInput>;

/* ---------- users ---------- */
export const inviteInput = z
  .object({
    email: zEmail,
    name: zName,
    role: z.enum(ROLES),
    institutionId: zId.nullish(),
    functions: z.array(zFunction).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.role === "planner" && !v.institutionId) ctx.addIssue({ code: "custom", path: ["institutionId"], message: req });
    if (v.role === "zzp" && v.functions.length === 0) ctx.addIssue({ code: "custom", path: ["functions"], message: "errors.field.functions" });
  });
export type InviteInput = z.input<typeof inviteInput>;

export const updateUserInput = z.object({
  name: zName.optional(),
  email: zEmail.optional(),
  institutionId: zId.optional(),
});
export type UpdateUserInput = z.input<typeof updateUserInput>;

/** Own account: name and language. E-mail changes go via Next2Care (copy: account.email.change, B-SEC-3). */
export const updateOwnAccountInput = z.object({
  name: zName.optional(),
  lang: z.enum(LOCALES).optional(),
});
export type UpdateOwnAccountInput = z.input<typeof updateOwnAccountInput>;

export const notifyPrefsInput = z.object({ muted: z.array(z.enum(NOTIFY_GROUPS)).max(NOTIFY_GROUPS.length) });

/* ---------- zzp profile ---------- */
export const zzpProfileInput = z.object({
  name: zName.optional(),
  functions: z.array(zFunction).min(1, "errors.field.functions").optional(),
  ownRateCents: zOptCents,
  kvkNumber: zKvk.optional(),
  phone: zPhone.optional(),
});
export type ZzpProfileInput = z.input<typeof zzpProfileInput>;

const zOptDateTime = z.coerce.date({ errorMap: () => ({ message: "errors.field.date" }) }).nullish();
export const zzpChecksInput = z.object({
  bigNumber: zBigNumber.nullish(),
  bigResult: z.enum(BIG_RESULTS).nullish(),
  bigCheckedAt: zOptDateTime,
  vogSeenAt: zOptDateTime,
  vogIssueDate: zDate.nullish(),
  kvkCheckedAt: zOptDateTime,
  wtzaCheckedAt: zOptDateTime,
  diplomaCheckedAt: zOptDateTime,
});
export type ZzpChecksInput = z.input<typeof zzpChecksInput>;

export const availabilityInput = z.object({ date: zDate, unavailable: z.boolean() });

/* ---------- shifts ---------- */
export const shiftInput = z.object({
  institutionId: zId,
  departmentId: zId,
  date: zDate,
  start: zTime,
  end: zTime,
  breakMin: zBreak.default(0),
  function: zFunction,
  rateCents: zOptCents,
  urgent: z.boolean().default(false),
  /** Short practical note. No instructions, no client data (B-DBA-5, B-SEC-10). */
  notes: zShortText(200).default(""),
  count: z.coerce.number().int().min(1).max(10).default(1),
});
export type ShiftInput = z.input<typeof shiftInput>;

export const shiftEditInput = shiftInput.omit({ institutionId: true, count: true }).partial();
export type ShiftEditInput = z.input<typeof shiftEditInput>;

export const cancelInput = z.object({ reasonCode: z.enum(CANCEL_REASONS, { errorMap: () => ({ message: "cancel.reason.error" }) }) });
export const declineInput = z.object({ reasonCode: z.enum(DECLINE_REASONS, { errorMap: () => ({ message: "errors.field.reason" }) }) });

export const settingsInput = z.object({
  cancellationTermsNl: z.string().trim().max(4000, "errors.field.tooLong").optional(),
  cancellationTermsEn: z.string().trim().max(4000, "errors.field.tooLong").optional(),
  termsVersion: z.string().trim().min(1, req).max(40, "errors.field.tooLong").optional(),
  freeCancelHours: z.coerce.number().int("errors.field.integer").min(0, "errors.field.min").max(720, "errors.field.max").optional(),
  paymentTermDays: z.coerce.number().int("errors.field.integer").min(0, "errors.field.min").max(365, "errors.field.max").optional(),
});
export type SettingsInput = z.input<typeof settingsInput>;

export const hoursInput = z.object({ start: zTime, end: zTime, breakMin: zBreak.default(0) });
export type HoursInput = z.input<typeof hoursInput>;

export const returnHoursInput = z.object({ note: z.string({ required_error: req }).trim().min(1, req).max(200, "errors.field.tooLong") });

export const shiftListFilter = z.object({
  institutionId: zId.optional(),
  status: z.enum(["open", "offered", "placed", "cancelled"]).optional(),
  displayStatus: z.string().max(30).optional(),
  function: zFunction.optional(),
  zzpProfileId: zId.optional(),
  from: zDate.optional(),
  to: zDate.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type ShiftListFilter = z.input<typeof shiftListFilter>;

export const pagingInput = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export { z };

import { fromZod } from "./errors";

/** Validate input; throws AppError("validation") with per-field i18n keys. */
export function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input);
  if (!r.success) throw fromZod(r.error);
  return r.data;
}
