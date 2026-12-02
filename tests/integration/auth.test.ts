import { describe, expect, it } from "vitest";
import { LoginAttempt, Session, Token, User } from "@/models";
import { acceptTerms, changePassword, consumeToken, hasAcceptedCurrentTerms, inspectToken, login, logout, resolveSession } from "@/server/auth";
import { createResetLink, deactivateUser, getMe, inviteUser, reactivateUser, reissueInvite } from "@/server/services/users";
import { updateSettings } from "@/server/services/settings";
import { createAdmin, createInstitution, createZzp, expectAppError, HAS_DB, PASSWORD, setNow, useTestDb } from "./helpers";

const tokenOf = (url: string) => url.split("/").pop()!;

describe.skipIf(!HAS_DB)("auth: invites, login, sessions, reset", () => {
  useTestDb("auth");

  it("invite → set password with terms → logged in; token is single use", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const res = await inviteUser(admin, { email: "Planner@Example.NL", name: "Pia Planner", role: "planner", institutionId: inst.id });
    expect(res.user.email).toBe("planner@example.nl");
    expect(res.user.invited).toBe(true);
    expect(res.inviteUrl).toMatch(/\/uitnodiging\/[A-Za-z0-9_-]{43}$/);
    const raw = tokenOf(res.inviteUrl);
    expect(await Token.countDocuments({ tokenHash: raw })).toBe(0); // only the hash is stored

    const info = await inspectToken("invite", raw);
    expect(info).toMatchObject({ valid: true, name: "Pia Planner", role: "planner" });
    expect(info.institutionName).toBe(inst.doc.name);

    await expectAppError(consumeToken("invite", raw, PASSWORD, { acceptTerms: false }), "validation", "terms.error.unchecked");
    await expectAppError(consumeToken("invite", raw, "wachtwoord", { acceptTerms: true }), "validation", "password.error.short");
    await expectAppError(consumeToken("invite", raw, "Wachtwoord2026", { acceptTerms: true }), "validation", "password.error.common");
    // failures above did not burn the token
    const { session, actor } = await consumeToken("invite", raw, PASSWORD, { acceptTerms: true });
    expect(actor.role).toBe("planner");
    expect(actor.institutionId).toBe(inst.id);
    expect(await hasAcceptedCurrentTerms(actor)).toBe(true);
    expect((await resolveSession(session.token))?.actor.id).toBe(actor.id);

    await expectAppError(consumeToken("invite", raw, PASSWORD, { acceptTerms: true }), "rule", "errors.token.invalid");
    expect((await inspectToken("invite", raw)).valid).toBe(false);
  });

  it("refuses a duplicate e-mail and expired invites; reissue makes a new link", async () => {
    const admin = await createAdmin();
    const res = await inviteUser(admin, { email: "z@example.nl", name: "Zed", role: "zzp", functions: ["vig"] });
    await expectAppError(inviteUser(admin, { email: "Z@example.nl", name: "Zed 2", role: "zzp", functions: ["vig"] }), "validation", "admin.accounts.invite.emailTaken");
    setNow(new Date(Date.now() + 8 * 86_400_000));
    expect((await inspectToken("invite", tokenOf(res.inviteUrl))).valid).toBe(false);
    await expectAppError(consumeToken("invite", tokenOf(res.inviteUrl), PASSWORD, { acceptTerms: true }), "rule", "errors.token.invalid");
    setNow(new Date());
    const again = await reissueInvite(admin, res.user.id);
    expect(again.inviteUrl).not.toBe(res.inviteUrl);
    const { actor } = await consumeToken("invite", tokenOf(again.inviteUrl), PASSWORD, { acceptTerms: true });
    expect(actor.zzpProfileId).toBeTruthy();
  });

  it("login: success, generic error, rate limit and lockout", async () => {
    const zzp = await createZzp();
    const ok = await login(zzp.email.toUpperCase(), PASSWORD);
    expect(ok.actor.id).toBe(zzp.id);
    await expectAppError(login(zzp.email, "verkeerd wachtwoord"), "unauthenticated", "login.error.invalid");
    await expectAppError(login("unknown@example.nl", PASSWORD), "unauthenticated", "login.error.invalid");

    for (let i = 0; i < 4; i++) await expectAppError(login(zzp.email, "fout fout fout"), "unauthenticated", "login.error.invalid");
    // 5th failure in the window → locked, even with the right password
    await expectAppError(login(zzp.email, PASSWORD), "rate_limited", "login.error.locked");
    const doc = await LoginAttempt.findOne({ email: zzp.email }).lean();
    expect(doc?.lockedUntil).toBeTruthy();
    setNow(new Date(Date.now() + 16 * 60_000));
    const again = await login(zzp.email, PASSWORD);
    expect(again.actor.id).toBe(zzp.id);
    expect(await LoginAttempt.countDocuments({ email: zzp.email })).toBe(0);
  });

  it("unknown e-mails are rate limited too (no account enumeration)", async () => {
    for (let i = 0; i < 5; i++) await expectAppError(login("ghost@example.nl", "x".repeat(12)), "unauthenticated");
    await expectAppError(login("ghost@example.nl", "x".repeat(12)), "rate_limited");
  });

  it("deactivated users cannot log in and lose their sessions; reactivation restores login", async () => {
    const admin = await createAdmin();
    const zzp = await createZzp();
    const { session } = await login(zzp.email, PASSWORD);
    await deactivateUser(admin, zzp.id);
    expect(await resolveSession(session.token)).toBeNull();
    expect(await Session.countDocuments({ user: zzp.id })).toBe(0);
    await expectAppError(login(zzp.email, PASSWORD), "unauthenticated", "login.error.invalid");
    await expectAppError(deactivateUser(admin, admin.id), "rule", "admin.accounts.self");
    await reactivateUser(admin, zzp.id);
    expect((await login(zzp.email, PASSWORD)).actor.id).toBe(zzp.id);
  });

  it("reset link: 1 hour, single use, revokes other sessions", async () => {
    const admin = await createAdmin();
    const zzp = await createZzp();
    const old = await login(zzp.email, PASSWORD);
    const { resetUrl } = await createResetLink(admin, zzp.id);
    expect(resetUrl).toContain("/wachtwoord-herstellen/");
    setNow(new Date(Date.now() + 61 * 60_000));
    await expectAppError(consumeToken("reset", tokenOf(resetUrl), "nieuwe testzin 77"), "rule", "errors.token.invalid");
    setNow(new Date());
    const fresh = await createResetLink(admin, zzp.id);
    const res = await consumeToken("reset", tokenOf(fresh.resetUrl), "nieuwe testzin 77");
    expect(res.actor.id).toBe(zzp.id);
    expect(await resolveSession(old.session.token)).toBeNull();
    await expectAppError(consumeToken("reset", tokenOf(fresh.resetUrl), "nog een testzin 88"), "rule", "errors.token.invalid");
    await expectAppError(login(zzp.email, PASSWORD), "unauthenticated");
    expect((await login(zzp.email, "nieuwe testzin 77")).actor.id).toBe(zzp.id);
    // an invite token cannot be used as a reset token
    const inv = await inviteUser(admin, { email: "x@example.nl", name: "X", role: "zzp", functions: ["vig"] });
    await expectAppError(consumeToken("reset", tokenOf(inv.inviteUrl), PASSWORD), "rule", "errors.token.invalid");
  });

  it("sessions slide and logout destroys them; password change revokes others", async () => {
    const zzp = await createZzp();
    const a = await login(zzp.email, PASSWORD);
    const b = await login(zzp.email, PASSWORD);
    const before = await Session.findOne({}).sort({ expiresAt: 1 }).lean();
    setNow(new Date(Date.now() + 2 * 3_600_000));
    await resolveSession(a.session.token);
    const slid = await Session.findById(before!._id).lean();
    expect(slid!.expiresAt.getTime()).toBeGreaterThanOrEqual(before!.expiresAt.getTime());
    setNow(new Date());
    await changePassword(a.actor, PASSWORD, "andere testzin 55", a.session.token);
    expect(await resolveSession(a.session.token)).not.toBeNull();
    expect(await resolveSession(b.session.token)).toBeNull();
    await expectAppError(changePassword(a.actor, "fout wachtwoord", "nog een zin 99"), "validation", "account.password.wrong");
    await logout(a.session.token, a.actor);
    expect(await resolveSession(a.session.token)).toBeNull();
    setNow(new Date(Date.now() + 31 * 86_400_000));
    const c = await login(zzp.email, "andere testzin 55");
    setNow(new Date(Date.now() + 62 * 86_400_000));
    expect(await resolveSession(c.session.token)).toBeNull(); // expired after 30 days without use
  });

  it("terms acknowledgement follows the terms version setting", async () => {
    const admin = await createAdmin();
    const zzp = await createZzp();
    expect(await hasAcceptedCurrentTerms(zzp)).toBe(true);
    await updateSettings(admin, { termsVersion: "2027-01" });
    expect(await hasAcceptedCurrentTerms(zzp)).toBe(false);
    await acceptTerms(zzp);
    const me = await getMe({ ...zzp, termsAcceptedVersion: "2027-01" });
    expect(me.termsAcceptedVersion).toBe("2027-01");
    expect(await User.countDocuments({ termsAcceptedAt: { $ne: null } })).toBeGreaterThan(0);
  });
});
