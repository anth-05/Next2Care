/**
 * Authentication core (D2): login with rate limit, sessions, invite/reset tokens, password changes.
 * No Next.js imports here, so it is testable against a plain MongoDB. Cookie handling: src/server/session.ts.
 */
import { connectDb } from "@/lib/db";
import { Institution, LoginAttempt, Session, Token, User, type IUser, type TokenType } from "@/models";
import { actorFromUser, type Actor } from "./actor";
import { audit } from "./audit";
import { now } from "./clock";
import { getConfig } from "./config";
import { randomToken, sha256 } from "./crypto";
import { AppError } from "./errors";
import { oid } from "./ids";
import { dummyVerify, hashPassword, passwordProblem, verifyPassword } from "./password";
import { currentTermsVersion } from "./services/settings";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Sliding expiry is refreshed at most once per hour per session (fewer writes). */
const SLIDE_EVERY_MS = HOUR;

const invalidLogin = () => new AppError("unauthenticated", "login.error.invalid");

export function normaliseEmail(email: string): string {
  return String(email ?? "").trim().toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Rate limit                                                          */
/* ------------------------------------------------------------------ */

async function isLocked(email: string): Promise<boolean> {
  const doc = await LoginAttempt.findOne({ email }, { lockedUntil: 1 }).lean();
  return Boolean(doc?.lockedUntil && doc.lockedUntil.getTime() > now().getTime());
}

async function recordFailure(email: string): Promise<void> {
  const cfg = getConfig();
  const t = now();
  const windowStart = new Date(t.getTime() - cfg.loginWindowMinutes * MINUTE);
  const doc = await LoginAttempt.findOneAndUpdate(
    { email },
    { $push: { failures: { $each: [t], $slice: -20 } } },
    { upsert: true, new: true },
  ).lean();
  const recent = (doc?.failures ?? []).filter((f) => new Date(f).getTime() > windowStart.getTime());
  if (recent.length >= cfg.loginMaxFailures) {
    await LoginAttempt.updateOne(
      { email },
      { $set: { lockedUntil: new Date(t.getTime() + cfg.loginLockMinutes * MINUTE), failures: [] } },
    );
  }
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

export interface NewSession {
  token: string;
  expiresAt: Date;
}

export async function createSession(userId: string): Promise<NewSession> {
  await connectDb();
  const token = randomToken();
  const t = now();
  const expiresAt = new Date(t.getTime() + getConfig().sessionDays * DAY);
  await Session.create({ tokenHash: sha256(token), user: oid(userId), expiresAt, lastSeenAt: t });
  return { token, expiresAt };
}

/**
 * Look up the user for a raw session token. Returns null when unknown, expired, or the user is inactive.
 * Slides the expiry (30 days from last use).
 */
export async function resolveSession(token: string | null | undefined): Promise<{ user: IUser; actor: Actor } | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  await connectDb();
  const t = now();
  const session = await Session.findOne({ tokenHash: sha256(token) }).lean();
  if (!session || session.expiresAt.getTime() <= t.getTime()) return null;
  const user = await User.findById(session.user).lean();
  if (!user || !user.active || !user.passwordHash) return null;
  if (t.getTime() - session.lastSeenAt.getTime() > SLIDE_EVERY_MS) {
    await Session.updateOne(
      { _id: session._id },
      { $set: { lastSeenAt: t, expiresAt: new Date(t.getTime() + getConfig().sessionDays * DAY) } },
    );
  }
  return { user: user as IUser, actor: actorFromUser(user as IUser) };
}

export async function destroySession(token: string | null | undefined): Promise<void> {
  if (!token) return;
  await connectDb();
  await Session.deleteOne({ tokenHash: sha256(token) });
}

export async function revokeAllSessions(userId: string, exceptToken?: string): Promise<void> {
  await connectDb();
  const filter: Record<string, unknown> = { user: oid(userId) };
  if (exceptToken) filter.tokenHash = { $ne: sha256(exceptToken) };
  await Session.deleteMany(filter);
}

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

/**
 * Check e-mail + password. Generic error for every failure ("e-mailadres of wachtwoord onjuist"),
 * lockout after too many failures. Returns a new session token on success.
 */
export async function login(emailInput: string, password: string): Promise<{ session: NewSession; actor: Actor }> {
  await connectDb();
  const email = normaliseEmail(emailInput);
  if (!email || typeof password !== "string" || !password) throw invalidLogin();
  if (await isLocked(email)) throw new AppError("rate_limited", "login.error.locked", { params: { minutes: getConfig().loginLockMinutes } });

  const user = await User.findOne({ email }).lean();
  if (!user || !user.passwordHash) {
    await dummyVerify(password);
    await recordFailure(email);
    throw invalidLogin();
  }
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok || !user.active) {
    await recordFailure(email);
    throw invalidLogin();
  }
  await LoginAttempt.deleteOne({ email });
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: now(), inactivityWarnedAt: null } });
  const actor = actorFromUser(user as IUser);
  const session = await createSession(actor.id);
  await audit(actor, { action: "auth.login", entity: "user", entityId: user._id });
  return { session, actor };
}

export async function logout(token: string | null | undefined, actor: Actor | null): Promise<void> {
  await destroySession(token);
  if (actor) await audit(actor, { action: "auth.logout", entity: "user", entityId: actor.id });
}

/* ------------------------------------------------------------------ */
/* Invite and reset tokens                                             */
/* ------------------------------------------------------------------ */

function tokenPath(type: TokenType): string {
  return type === "invite" ? "/uitnodiging/" : "/wachtwoord-herstellen/";
}

/**
 * Create a single-use token for a user and return the full link (shown once to the admin, D2).
 * Older unused tokens of the same type for this user are removed.
 */
export async function issueToken(userId: string, type: TokenType): Promise<{ url: string; expiresAt: Date }> {
  await connectDb();
  const cfg = getConfig();
  const raw = randomToken();
  const ttl = type === "invite" ? cfg.inviteTtlHours * HOUR : cfg.resetTtlMinutes * MINUTE;
  const expiresAt = new Date(now().getTime() + ttl);
  await Token.deleteMany({ user: oid(userId), type });
  await Token.create({ type, tokenHash: sha256(raw), user: oid(userId), expiresAt });
  return { url: `${cfg.appUrl}${tokenPath(type)}${raw}`, expiresAt };
}

export interface TokenInfo {
  valid: boolean;
  name?: string;
  role?: IUser["role"];
  /** Planner invites: the institution they are invited for. */
  institutionName?: string | null;
}

/** For the invite/reset page: is the token usable, and whose is it (first name only shown on screen). */
export async function inspectToken(type: TokenType, raw: string): Promise<TokenInfo> {
  if (!raw || raw.length < 20 || raw.length > 200) return { valid: false };
  await connectDb();
  const tok = await Token.findOne({ tokenHash: sha256(raw), type }).lean();
  if (!tok || tok.usedAt || tok.expiresAt.getTime() <= now().getTime()) return { valid: false };
  const user = await User.findById(tok.user, { name: 1, role: 1, active: 1, institution: 1 }).lean();
  if (!user || !user.active) return { valid: false };
  const inst = user.institution ? await Institution.findById(user.institution, { name: 1 }).lean() : null;
  return { valid: true, name: user.name, role: user.role, institutionName: inst?.name ?? null };
}

/**
 * Use an invite or reset token to set a password. Single use (atomic), checks expiry and the password
 * policy (before burning the token), revokes all sessions and returns a fresh session.
 * For invites, `acceptTermsVersion` records the terms acknowledgement (B-PAGE-2).
 */
export async function consumeToken(
  type: TokenType,
  raw: string,
  newPassword: string,
  opts: { acceptTerms?: boolean } = {},
): Promise<{ session: NewSession; actor: Actor }> {
  await connectDb();
  const t = now();
  const tokenHash = sha256(String(raw ?? ""));
  const pending = await Token.findOne({ tokenHash, type, usedAt: null, expiresAt: { $gt: t } }).lean();
  if (!pending) throw new AppError("rule", "errors.token.invalid");
  const user = await User.findById(pending.user).lean();
  if (!user || !user.active) throw new AppError("rule", "errors.token.invalid");
  const problem = passwordProblem(newPassword, user.email);
  if (problem) throw new AppError("validation", problem, { fields: { password: problem } });
  if (type === "invite" && !opts.acceptTerms) {
    throw new AppError("validation", "terms.error.unchecked", { fields: { acceptTerms: "terms.error.unchecked" } });
  }

  const claimed = await Token.findOneAndUpdate(
    { _id: pending._id, usedAt: null, expiresAt: { $gt: t } },
    { $set: { usedAt: t } },
    { new: true },
  ).lean();
  if (!claimed) throw new AppError("rule", "errors.token.invalid");

  const set: Record<string, unknown> = { passwordHash: await hashPassword(newPassword), passwordChangedAt: t, lastLoginAt: t };
  if (type === "invite") {
    set.termsAcceptedVersion = await currentTermsVersion();
    set.termsAcceptedAt = t;
  }
  await User.updateOne({ _id: user._id }, { $set: set });
  await Session.deleteMany({ user: user._id });
  await Token.deleteMany({ user: user._id, type, _id: { $ne: claimed._id } });
  await LoginAttempt.deleteOne({ email: user.email });

  const fresh = (await User.findById(user._id).lean()) as IUser;
  const actor = actorFromUser(fresh);
  await audit(actor, { action: type === "invite" ? "auth.invite_accepted" : "auth.password_reset", entity: "user", entityId: user._id });
  const session = await createSession(actor.id);
  return { session, actor };
}

/** Change own password (needs the current one). Other sessions are revoked. */
export async function changePassword(actor: Actor, currentPassword: string, newPassword: string, keepToken?: string): Promise<void> {
  await connectDb();
  const user = await User.findById(oid(actor.id)).lean();
  if (!user || !user.active) throw new AppError("unauthenticated", "errors.auth.required");
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError("validation", "account.password.wrong", { fields: { currentPassword: "account.password.wrong" } });
  }
  const problem = passwordProblem(newPassword, user.email);
  if (problem) throw new AppError("validation", problem, { fields: { newPassword: problem } });
  const t = now();
  await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(newPassword), passwordChangedAt: t } });
  await revokeAllSessions(actor.id, keepToken);
  await audit(actor, { action: "auth.password_changed", entity: "user", entityId: user._id });
}

/** Record the terms acknowledgement (B-PAGE-2): version + timestamp. Not consent. */
export async function acceptTerms(actor: Actor): Promise<void> {
  await connectDb();
  const version = await currentTermsVersion();
  const before = await User.findById(oid(actor.id), { termsAcceptedVersion: 1 }).lean();
  if (before?.termsAcceptedVersion === version) return;
  await User.updateOne({ _id: oid(actor.id) }, { $set: { termsAcceptedVersion: version, termsAcceptedAt: now() } });
  await audit(actor, {
    action: "user.terms_accepted",
    entity: "user",
    entityId: actor.id,
    before: { termsAcceptedVersion: before?.termsAcceptedVersion ?? null },
    after: { termsAcceptedVersion: version },
  });
}

export async function hasAcceptedCurrentTerms(actor: Actor): Promise<boolean> {
  return actor.termsAcceptedVersion === (await currentTermsVersion());
}
