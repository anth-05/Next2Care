/**
 * Accounts. Admin manages everyone; every user manages their own name, language and notification settings.
 * Who may call:
 *  - listUsers, getUser, inviteUser, reissueInvite, createResetLink, updateUser, deactivateUser, reactivateUser: admin.
 *  - getMe, updateOwnAccount, setNotifyPrefs, logoutEverywhere: any signed-in user (self).
 */
import type { FilterQuery } from "mongoose";
import { NOTIFY_GROUPS, type Locale, type NotifyGroup, type Role } from "@/lib/constants";
import { connectDb } from "@/lib/db";
import { Institution, Session, Token, User, ZzpProfile, type IUser } from "@/models";
import { assertRole, type Actor } from "../actor";
import { audit } from "../audit";
import { issueToken, revokeAllSessions } from "../auth";
import { AppError, forbidden, notFound, ruleError } from "../errors";
import { oid } from "../ids";
import { inviteInput, notifyPrefsInput, parse, updateOwnAccountInput, updateUserInput, type InviteInput, type UpdateOwnAccountInput, type UpdateUserInput } from "../validation";

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: Role;
  institutionId: string | null;
  institutionName: string | null;
  zzpProfileId: string | null;
  active: boolean;
  /** Invited but no password set yet. */
  invited: boolean;
  lang: Locale;
  lastLoginAt: string | null;
  deletionRequestedAt: string | null;
  createdAt: string;
}

const iso = (d?: Date | null) => (d ? new Date(d).toISOString() : null);

async function toDTOs(users: IUser[]): Promise<UserDTO[]> {
  const instIds = [...new Set(users.map((u) => u.institution).filter(Boolean).map(String))];
  const insts = instIds.length ? await Institution.find({ _id: { $in: instIds } }, { name: 1 }).lean() : [];
  const names = new Map(insts.map((i) => [String(i._id), i.name]));
  return users.map((u) => ({
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    institutionId: u.institution ? String(u.institution) : null,
    institutionName: u.institution ? (names.get(String(u.institution)) ?? null) : null,
    zzpProfileId: u.zzpProfile ? String(u.zzpProfile) : null,
    active: u.active,
    invited: !u.passwordHash,
    lang: u.lang,
    lastLoginAt: iso(u.lastLoginAt),
    deletionRequestedAt: iso(u.deletionRequestedAt),
    createdAt: iso(u.createdAt)!,
  }));
}

const PUBLIC_FIELDS = { passwordHash: 1, name: 1, email: 1, role: 1, institution: 1, zzpProfile: 1, active: 1, lang: 1, lastLoginAt: 1, deletionRequestedAt: 1, createdAt: 1 };

async function loadUser(id: string): Promise<IUser> {
  await connectDb();
  const u = await User.findById(oid(id), PUBLIC_FIELDS).lean<IUser>();
  if (!u) throw notFound();
  return u;
}

/** Admin: accounts by tab (active = can log in, invited = no password yet, inactive = deactivated). */
export async function listUsers(actor: Actor, opts: { tab?: "active" | "invited" | "inactive"; role?: Role; q?: string } = {}): Promise<UserDTO[]> {
  assertRole(actor, "admin");
  await connectDb();
  const filter: FilterQuery<IUser> = {};
  if (opts.tab === "inactive") filter.active = false;
  else if (opts.tab === "invited") Object.assign(filter, { active: true, passwordHash: null });
  else if (opts.tab === "active") Object.assign(filter, { active: true, passwordHash: { $ne: null } });
  if (opts.role) filter.role = opts.role;
  if (opts.q) {
    const rx = { $regex: opts.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 60), $options: "i" };
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(filter, PUBLIC_FIELDS).sort({ name: 1 }).limit(500).lean<IUser[]>();
  return toDTOs(users);
}

export async function getUser(actor: Actor, id: string): Promise<UserDTO> {
  assertRole(actor, "admin");
  return (await toDTOs([await loadUser(id)]))[0];
}

/**
 * Admin: create an account and return a one-time invite link (7 days) to copy (no e-mail in v1, D2).
 * Planner needs an institution; zzp gets a profile with the given functions.
 */
export async function inviteUser(actor: Actor, input: InviteInput): Promise<{ user: UserDTO; inviteUrl: string; expiresAt: string }> {
  assertRole(actor, "admin");
  const data = parse(inviteInput, input);
  await connectDb();
  if (await User.exists({ email: data.email })) {
    throw new AppError("validation", "admin.accounts.invite.emailTaken", { fields: { email: "admin.accounts.invite.emailTaken" } });
  }
  if (data.role === "planner") {
    const inst = await Institution.findById(oid(data.institutionId!), { active: 1 }).lean();
    if (!inst || !inst.active) throw new AppError("validation", "errors.validation", { fields: { institutionId: "errors.field.invalid" } });
  }
  const user = await User.create({
    email: data.email,
    name: data.name,
    role: data.role,
    institution: data.role === "planner" ? oid(data.institutionId!) : null,
    passwordHash: null,
  });
  if (data.role === "zzp") {
    const profile = await ZzpProfile.create({ user: user._id, name: data.name, functions: data.functions });
    await User.updateOne({ _id: user._id }, { $set: { zzpProfile: profile._id } });
  }
  const { url, expiresAt } = await issueToken(String(user._id), "invite");
  await audit(actor, { action: "user.invited", entity: "user", entityId: user._id, after: { email: data.email, name: data.name, role: data.role, institutionId: data.institutionId ?? null, functions: data.functions } });
  return { user: await getUser(actor, String(user._id)), inviteUrl: url, expiresAt: expiresAt.toISOString() };
}

/** Admin: new invite link for someone who has not set a password yet (old link stops working). */
export async function reissueInvite(actor: Actor, userId: string): Promise<{ inviteUrl: string; expiresAt: string }> {
  assertRole(actor, "admin");
  const u = await loadUser(userId);
  if (u.passwordHash) throw ruleError("errors.user.alreadyActive");
  if (!u.active) throw ruleError("errors.user.inactive");
  const { url, expiresAt } = await issueToken(userId, "invite");
  await audit(actor, { action: "user.invite_reissued", entity: "user", entityId: u._id });
  return { inviteUrl: url, expiresAt: expiresAt.toISOString() };
}

/** Admin: one-time password reset link (1 hour) to give to the user. */
export async function createResetLink(actor: Actor, userId: string): Promise<{ resetUrl: string; expiresAt: string }> {
  assertRole(actor, "admin");
  const u = await loadUser(userId);
  if (!u.active) throw ruleError("errors.user.inactive");
  if (!u.passwordHash) throw ruleError("errors.user.notActivated");
  const { url, expiresAt } = await issueToken(userId, "reset");
  await audit(actor, { action: "user.reset_link_created", entity: "user", entityId: u._id });
  return { resetUrl: url, expiresAt: expiresAt.toISOString() };
}

/** Admin: change name, e-mail or (planner) institution. */
export async function updateUser(actor: Actor, userId: string, input: UpdateUserInput): Promise<UserDTO> {
  assertRole(actor, "admin");
  const data = parse(updateUserInput, input);
  const u = await loadUser(userId);
  const set: Record<string, unknown> = {};
  if (data.name && data.name !== u.name) set.name = data.name;
  if (data.email && data.email !== u.email) {
    if (await User.exists({ email: data.email, _id: { $ne: u._id } })) {
      throw new AppError("validation", "admin.accounts.invite.emailTaken", { fields: { email: "admin.accounts.invite.emailTaken" } });
    }
    set.email = data.email;
  }
  if (data.institutionId && u.role === "planner" && data.institutionId !== String(u.institution)) {
    const inst = await Institution.findById(oid(data.institutionId), { active: 1 }).lean();
    if (!inst || !inst.active) throw new AppError("validation", "errors.validation", { fields: { institutionId: "errors.field.invalid" } });
    set.institution = oid(data.institutionId);
  }
  if (!Object.keys(set).length) return getUser(actor, userId);
  await User.updateOne({ _id: u._id }, { $set: set });
  if (set.name && u.zzpProfile) await ZzpProfile.updateOne({ _id: u.zzpProfile }, { $set: { name: set.name } });
  if (set.email || set.institution) await revokeAllSessions(userId); // re-login with the new identity/scope
  await audit(actor, { action: "user.updated", entity: "user", entityId: u._id, before: { name: u.name, email: u.email, institution: u.institution ?? null }, after: { name: set.name ?? u.name, email: set.email ?? u.email, institution: set.institution ?? u.institution ?? null } });
  return getUser(actor, userId);
}

/** Admin: block login immediately and revoke all sessions and open links (B-DSR-4). Not for yourself. */
export async function deactivateUser(actor: Actor, userId: string): Promise<UserDTO> {
  assertRole(actor, "admin");
  if (userId === actor.id) throw ruleError("admin.accounts.self");
  const u = await loadUser(userId);
  if (u.active) {
    await User.updateOne({ _id: u._id }, { $set: { active: false } });
    await Session.deleteMany({ user: u._id });
    await Token.deleteMany({ user: u._id });
    await audit(actor, { action: "user.deactivated", entity: "user", entityId: u._id, before: { active: true }, after: { active: false } });
  }
  return getUser(actor, userId);
}

export async function reactivateUser(actor: Actor, userId: string): Promise<UserDTO> {
  assertRole(actor, "admin");
  const u = await loadUser(userId);
  if (!u.active) {
    await User.updateOne({ _id: u._id }, { $set: { active: true } });
    await audit(actor, { action: "user.reactivated", entity: "user", entityId: u._id, before: { active: false }, after: { active: true } });
  }
  return getUser(actor, userId);
}

/* ---------- self service ---------- */

export interface MeDTO extends UserDTO {
  notifyPrefs: { muted: NotifyGroup[] };
  /** Groups this role can mute (account.notify.*). */
  mutableGroups: NotifyGroup[];
  termsAcceptedVersion: string | null;
  termsAcceptedAt: string | null;
}

export async function getMe(actor: Actor): Promise<MeDTO> {
  await connectDb();
  const u = await User.findById(oid(actor.id)).lean<IUser>();
  if (!u) throw forbidden();
  const [dto] = await toDTOs([u]);
  const mutableGroups = NOTIFY_GROUPS.filter((g) => {
    if (actor.role === "zzp") return g !== "change" && g !== "signup";
    if (actor.role === "planner") return g !== "newOpdracht" && g !== "urgent" && g !== "payment";
    return true;
  });
  return {
    ...dto,
    notifyPrefs: { muted: u.notifyPrefs?.muted ?? [] },
    mutableGroups,
    termsAcceptedVersion: u.termsAcceptedVersion ?? null,
    termsAcceptedAt: iso(u.termsAcceptedAt),
  };
}

/** Own name and language. */
export async function updateOwnAccount(actor: Actor, input: UpdateOwnAccountInput): Promise<MeDTO> {
  const data = parse(updateOwnAccountInput, input);
  await connectDb();
  const u = await User.findById(oid(actor.id), { name: 1, lang: 1, zzpProfile: 1 }).lean();
  if (!u) throw forbidden();
  const set: Record<string, unknown> = {};
  if (data.name && data.name !== u.name) set.name = data.name;
  if (data.lang && data.lang !== u.lang) set.lang = data.lang;
  if (Object.keys(set).length) {
    await User.updateOne({ _id: u._id }, { $set: set });
    if (set.name && u.zzpProfile) await ZzpProfile.updateOne({ _id: u.zzpProfile }, { $set: { name: set.name } });
    await audit(actor, { action: "user.self_updated", entity: "user", entityId: u._id, before: { name: u.name, lang: u.lang }, after: { name: set.name ?? u.name, lang: set.lang ?? u.lang } });
  }
  return getMe(actor);
}

/** Mute notification groups. Groups that cannot be muted for this role are ignored. */
export async function setNotifyPrefs(actor: Actor, input: { muted: string[] }): Promise<MeDTO> {
  const { muted } = parse(notifyPrefsInput, input);
  const me = await getMe(actor);
  const allowed = muted.filter((g) => me.mutableGroups.includes(g));
  await User.updateOne({ _id: oid(actor.id) }, { $set: { "notifyPrefs.muted": [...new Set(allowed)] } });
  await audit(actor, { action: "user.notify_prefs", entity: "user", entityId: actor.id, before: { muted: me.notifyPrefs.muted }, after: { muted: allowed } });
  return getMe(actor);
}

/** "Uitloggen op alle apparaten". */
export async function logoutEverywhere(actor: Actor): Promise<void> {
  await revokeAllSessions(actor.id);
  await audit(actor, { action: "auth.logout_all", entity: "user", entityId: actor.id });
}
