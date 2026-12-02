/*
 * Shared domain constants. Safe to import anywhere (server, client, tests): no DB, no Node APIs.
 * Stored values are stable codes that match the copy keys in docs/crew/design/copy.nl-en.md,
 * e.g. function "vig" → i18n key "function.vig", display status "geplaatst" → "status.geplaatst".
 */

export const ROLES = ["admin", "planner", "zzp"] as const;
export type Role = (typeof ROLES)[number];

/** Care functions a zzp'er can perform and an opdracht can ask for. Label key: `function.<code>`. */
export const FUNCTIONS = ["verpleegkundige", "vig", "helpende", "begeleider"] as const;
export type CareFunction = (typeof FUNCTIONS)[number];
/** Functions that need a valid BIG check before an offer or placement (B-CHK-4). */
export const BIG_REQUIRED_FUNCTIONS: readonly CareFunction[] = ["verpleegkundige"];

/** Stored opdracht status (D3). Display status is derived, see rules.deriveStatus. */
export const SHIFT_STATUS = ["open", "offered", "placed", "cancelled"] as const;
export type ShiftStatus = (typeof SHIFT_STATUS)[number];

export const SIGNUP_STATUS = ["pending", "confirmed", "declined", "withdrawn"] as const;
export type SignupStatus = (typeof SIGNUP_STATUS)[number];

export const HOURS_STATUS = ["submitted", "approved", "returned"] as const;
export type HoursStatus = (typeof HOURS_STATUS)[number];

/** Fixed cancellation reasons, never free text (B-SEC-10). Label key: `cancel.reason.<code>`. */
export const CANCEL_REASONS = ["personal", "double", "expired", "other"] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];
/** Which reasons each side may pick (ui-spec cancel dialog). Admin may use all four. */
export const CANCEL_REASONS_BY_ROLE: Record<Role, readonly CancelReason[]> = {
  zzp: ["personal", "double", "other"],
  planner: ["expired", "double", "other"],
  admin: CANCEL_REASONS,
};

/** Fixed reasons when Next2Care does not place a sign-up. Label key: `admin.signups.decline.reason.<code>`. */
export const DECLINE_REASONS = ["filled", "fit", "other"] as const;
export type DeclineReason = (typeof DECLINE_REASONS)[number];

/** BIG check result (B-CHK-1). Only "registered" passes the gate. Label key: `admin.zzp.big.result.<code>`. */
export const BIG_RESULTS = ["registered", "restriction", "notRegistered", "na"] as const;
export type BigResult = (typeof BIG_RESULTS)[number];

export const LOCALES = ["nl", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** In-app notification types. Text key: `notify.<type>`. */
export const NOTIFICATION_TYPES = [
  "newOpdracht",
  "urgent",
  "signup",
  "signupWithdrawn",
  "offer",
  "offerAccepted",
  "offerDeclined",
  "offerExpired",
  "offerWithdrawn",
  "placed",
  "placedPlanner",
  "notPlaced",
  "changed",
  "cancelled",
  "unplaced",
  "hoursSubmitted",
  "hoursApproved",
  "hoursReturned",
  "hoursReminder",
  "invoiced",
  "paid",
  "deletionRequest",
  "inactivity",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Mute groups shown on /account (label key `account.notify.<group>`). */
export const NOTIFY_GROUPS = ["newOpdracht", "urgent", "signup", "placement", "change", "hours", "payment"] as const;
export type NotifyGroup = (typeof NOTIFY_GROUPS)[number];
export const NOTIFY_GROUP_OF: Record<NotificationType, NotifyGroup | null> = {
  newOpdracht: "newOpdracht",
  urgent: "urgent",
  signup: "signup",
  signupWithdrawn: "signup",
  offer: "placement",
  offerAccepted: "placement",
  offerDeclined: "placement",
  offerExpired: "placement",
  offerWithdrawn: "placement",
  placed: "placement",
  placedPlanner: "placement",
  notPlaced: "placement",
  changed: "change",
  cancelled: "change",
  unplaced: "change",
  hoursSubmitted: "hours",
  hoursApproved: "hours",
  hoursReturned: "hours",
  hoursReminder: "hours",
  invoiced: "payment",
  paid: "payment",
  deletionRequest: null, // essential
  inactivity: null, // essential
};
/**
 * May this type be muted by this role? Essential types never; a zzp'er always gets changes,
 * cancellations and offers for their own opdrachten (copy: account.notify.locked).
 */
export function isMutable(type: NotificationType, role: Role): boolean {
  const group = NOTIFY_GROUP_OF[type];
  if (!group) return false;
  if (role === "zzp" && (group === "change" || type === "offer" || type === "placed")) return false;
  return true;
}

/** Derived status shown in the UI, highest priority first. Label key: `status.<code>`. */
export const DISPLAY_STATUS = [
  "geannuleerd",
  "betaald",
  "gefactureerd",
  "urenAkkoord",
  "teruggestuurd",
  "urenIngediend",
  "geplaatst",
  "aangeboden",
  "aangemeld",
  "open",
] as const;
export type DisplayStatus = (typeof DISPLAY_STATUS)[number];

export const SESSION_COOKIE = "n2c_session";
export const LANG_COOKIE = "lang";
