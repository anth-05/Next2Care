/**
 * Runtime configuration from environment variables, with safe defaults.
 * Read lazily (getConfig) so tests and scripts can set process.env first.
 * All periods are config values because the owner still has to confirm them (legal gate 3, retention table).
 */

function int(name: string, fallback: number, min = 0): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < min) {
    throw new Error(`Environment variable ${name} must be an integer >= ${min}`);
  }
  return n;
}

export interface AppConfig {
  appUrl: string;
  isProduction: boolean;
  sessionDays: number;
  inviteTtlHours: number;
  resetTtlMinutes: number;
  loginMaxFailures: number;
  loginWindowMinutes: number;
  loginLockMinutes: number;
  presumptionRateThresholdCents: number;
  bigCheckMaxMonths: number;
  offerTtlHours: number;
  termsVersion: string;
  retention: {
    fiscalYears: number;
    shiftNoHoursMonths: number;
    signupMonths: number;
    inactiveMonths: number;
    inactivityWarningDays: number;
    availabilityMonths: number;
    notificationDays: number;
    auditMonths: number;
    unacceptedInviteWeeks: number;
  };
  mailProvider: "none";
  allowDemoSeed: boolean;
}

export function getConfig(): AppConfig {
  return {
    appUrl: (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, ""),
    isProduction: process.env.NODE_ENV === "production",
    sessionDays: int("SESSION_DAYS", 30, 1),
    inviteTtlHours: int("INVITE_TTL_HOURS", 7 * 24, 1),
    resetTtlMinutes: int("RESET_TTL_MINUTES", 60, 5),
    loginMaxFailures: int("LOGIN_MAX_FAILURES", 5, 1),
    loginWindowMinutes: int("LOGIN_WINDOW_MINUTES", 15, 1),
    loginLockMinutes: int("LOGIN_LOCK_MINUTES", 15, 1),
    presumptionRateThresholdCents: int("PRESUMPTION_RATE_THRESHOLD_CENTS", 3800, 0),
    bigCheckMaxMonths: int("BIG_CHECK_MAX_MONTHS", 12, 1),
    offerTtlHours: int("OFFER_TTL_HOURS", 48, 1),
    termsVersion: process.env.TERMS_VERSION || "2026-12-concept",
    retention: {
      fiscalYears: int("RETENTION_FISCAL_YEARS", 7, 1),
      shiftNoHoursMonths: int("RETENTION_SHIFT_NO_HOURS_MONTHS", 12, 1),
      signupMonths: int("RETENTION_SIGNUP_MONTHS", 3, 1),
      inactiveMonths: int("RETENTION_INACTIVE_MONTHS", 24, 1),
      inactivityWarningDays: int("RETENTION_INACTIVITY_WARNING_DAYS", 30, 1),
      availabilityMonths: int("RETENTION_AVAILABILITY_MONTHS", 3, 1),
      notificationDays: int("RETENTION_NOTIFICATION_DAYS", 90, 1),
      auditMonths: int("RETENTION_AUDIT_MONTHS", 24, 1),
      unacceptedInviteWeeks: int("RETENTION_UNACCEPTED_INVITE_WEEKS", 4, 1),
    },
    mailProvider: "none",
    allowDemoSeed: process.env.ALLOW_DEMO_SEED === "true",
  };
}
