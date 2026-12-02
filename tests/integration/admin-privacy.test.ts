import { describe, expect, it } from "vitest";
import { AuditLog, Notification, Session, Setting, Shift, Token, User, ZzpProfile } from "@/models";
import { login } from "@/server/auth";
import { amsterdamToUtc, shiftInstants } from "@/server/rules";
import { listAuditLog } from "@/server/services/auditLog";
import { adminOverview, plannerOverview, zzpOverview } from "@/server/services/dashboard";
import { approveHours, submitHours } from "@/server/services/hours";
import { addDepartment, createInstitution as createInst, deleteInstitution, getInstitution, updateDepartment } from "@/server/services/institutions";
import { listNotifications, markAllRead, unreadCount } from "@/server/services/notifications";
import { confirmPlacement, signUp } from "@/server/services/placements";
import { exportMyData, listDeletionRequests, requestDeletion, runDeletion, withdrawDeletionRequest } from "@/server/services/privacy";
import { maybeRunRetention, runRetention } from "@/server/services/retention";
import { getSettings, updateSettings } from "@/server/services/settings";
import { createShifts, getShift } from "@/server/services/shifts";
import { getMe, setNotifyPrefs, updateOwnAccount } from "@/server/services/users";
import { getZzpProfile, listZzps, updateZzpChecks, updateZzpProfile } from "@/server/services/zzp";
import { createAdmin, createInstitution, createPlanner, createZzp, expectAppError, HAS_DB, inDays, PASSWORD, setNow, today, useTestDb } from "./helpers";

describe.skipIf(!HAS_DB)("admin: institutions, settings, zzp checks, dashboards, audit", () => {
  useTestDb("admin");

  it("institutions and departments CRUD with audit", async () => {
    const admin = await createAdmin();
    const inst = await createInst(admin, { name: "Huize Test", city: "Almere", maxRateCents: 6000, departments: [{ name: "Noord", address: "Weg 1", arrivalInfo: "Bel aan" }] });
    expect(inst.departments[0]).toMatchObject({ name: "Noord", incomplete: false });
    const withDept = await addDepartment(admin, inst.id, { name: "Zuid" });
    expect(withDept.departments[1].incomplete).toBe(true);
    const renamed = await updateDepartment(admin, inst.id, withDept.departments[1].id, { name: "Zuidvleugel", arrivalInfo: "Zij-ingang", address: "Weg 2" });
    expect(renamed.departments[1]).toMatchObject({ name: "Zuidvleugel", incomplete: false });
    const planner = await createPlanner(inst.id);
    expect((await getInstitution(admin, inst.id)).planners.map((p) => p.id)).toEqual([planner.id]);
    await expectAppError(createShifts(planner, { institutionId: inst.id, departmentId: inst.departments[0].id, date: inDays(2), start: "07:00", end: "15:00", function: "vig", rateCents: 6500 }), "validation", "errors.rate.aboveMax");
    await expectAppError(deleteInstitution(admin, inst.id), "rule", "errors.institution.inUse");
    const empty = await createInst(admin, { name: "Leeg" });
    await deleteInstitution(admin, empty.id);
    const log = await listAuditLog(admin, { entity: "institution" });
    expect(log.items.map((i) => i.action)).toEqual(expect.arrayContaining(["institution.created", "department.created", "department.updated", "institution.deleted"]));
    expect(log.items[0].actorName).toBe(admin.name);
  });

  it("settings: readable by all, admin-only update, audited; terms version stored on placements", async () => {
    const admin = await createAdmin();
    const zzp = await createZzp(["vig"]);
    expect(await getSettings(zzp)).toMatchObject({ freeCancelHours: 48, paymentTermDays: 14 });
    await expectAppError(updateSettings(zzp, { paymentTermDays: 1 }), "forbidden");
    const s = await updateSettings(admin, { cancellationTermsNl: "Kosteloos tot {hours} uur.", freeCancelHours: 24, paymentTermDays: 30, termsVersion: "v2" });
    expect(s).toMatchObject({ freeCancelHours: 24, paymentTermDays: 30, termsVersion: "v2" });
    expect(await AuditLog.countDocuments({ action: "settings.updated" })).toBe(1);
    await expectAppError(updateSettings(admin, { freeCancelHours: -1 }), "validation");
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const { shifts } = await createShifts(planner, { institutionId: inst.id, departmentId: inst.deptId, date: inDays(2), start: "07:00", end: "15:00", function: "vig" });
    await signUp(zzp, shifts[0].id);
    const placed = await confirmPlacement(admin, shifts[0].id, zzp.profileId);
    expect(placed.shift.placement?.termsVersion).toBe("v2");
  });

  it("zzp profile: self edit, admin checks stamp who checked; list shows check state", async () => {
    const admin = await createAdmin();
    const zzp = await createZzp(["verpleegkundige"]);
    const p = await updateZzpProfile(zzp, zzp.profileId, { ownRateCents: 5500, phone: "+31 6 1234 5678", kvkNumber: "87654321", functions: ["verpleegkundige", "vig"] });
    expect(p).toMatchObject({ ownRateCents: 5500, kvkNumber: "87654321" });
    await expectAppError(updateZzpProfile(zzp, zzp.profileId, { kvkNumber: "123" }), "validation");
    await expectAppError(updateZzpProfile(zzp, zzp.profileId, { functions: [] }), "validation");
    const checked = await updateZzpChecks(admin, zzp.profileId, { bigNumber: "12345678901", bigResult: "registered", vogSeenAt: new Date(), vogIssueDate: "2026-11-01" });
    expect(checked.checks).toMatchObject({ bigResult: "registered", bigCheckedBy: admin.id, vogCheckedBy: admin.id, bigValid: true });
    expect(checked.checks.bigCheckedAt).toBeTruthy();
    const self = await getZzpProfile(zzp);
    expect(self.checks.bigCheckedBy).toBeNull(); // who checked is admin-only
    const rows = await listZzps(admin, { function: "verpleegkundige" });
    expect(rows[0]).toMatchObject({ id: zzp.profileId, bigValid: true, active: true });
  });

  it("dashboards count the right things", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const zzp = await createZzp(["vig"]);
    await createZzp(["verpleegkundige"]); // no BIG check → checksNeeded
    const mk = async (over: Record<string, unknown> = {}) =>
      (await createShifts(planner, { institutionId: inst.id, departmentId: inst.deptId, date: inDays(1), start: "07:00", end: "15:00", function: "vig", rateCents: 3700, ...over })).shifts[0];
    const a = await mk();
    await mk({ urgent: true, start: "16:00", end: "22:00" });
    await signUp(zzp, a.id);
    const ov = await adminOverview(admin);
    expect(ov).toMatchObject({ signupsToConfirm: 1, urgentOpen: 1, checksNeeded: 1, rateWarnings: 2 });
    expect(ov.byInstitution.find((r) => r.institutionId === inst.id)).toMatchObject({ open: 2, signedUp: 1 });
    await confirmPlacement(admin, a.id, zzp.profileId);
    const po = await plannerOverview(planner, { weekOf: inDays(1) });
    expect(po).toMatchObject({ placed: 1, open: 1, urgentOpen: 1 });
    const zo = await zzpOverview(zzp);
    expect(zo.upcoming).toBe(1);
    expect(zo.next?.id).toBe(a.id);
  });

  it("notifications: list, unread count, mute groups", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const zzp = await createZzp(["vig"]);
    const mk = () => createShifts(admin, { institutionId: inst.id, departmentId: inst.deptId, date: inDays(1), start: "07:00", end: "15:00", function: "vig" });
    await mk();
    expect(await unreadCount(zzp)).toBe(1);
    const list = await listNotifications(zzp);
    expect(list.items[0]).toMatchObject({ type: "newOpdracht", read: false });
    expect(list.items[0].params).toMatchObject({ date: inDays(1), function: "vig" });
    await markAllRead(zzp);
    expect(await unreadCount(zzp)).toBe(0);
    const me = await setNotifyPrefs(zzp, { muted: ["newOpdracht", "change"] });
    expect(me.notifyPrefs.muted).toEqual(["newOpdracht"]); // zzp cannot mute changes to own opdrachten
    await mk();
    // Muted: still listed in /meldingen, but stored as read so the bell badge stays at 0.
    expect(await unreadCount(zzp)).toBe(0);
    const after = await listNotifications(zzp);
    expect(after.items).toHaveLength(2);
    expect(after.items[0]).toMatchObject({ type: "newOpdracht", read: true });
    const renamed = await updateOwnAccount(zzp, { name: "Nieuwe Naam", lang: "en" });
    expect(renamed).toMatchObject({ name: "Nieuwe Naam", lang: "en" });
    expect((await getZzpProfile(zzp)).name).toBe("Nieuwe Naam");
    expect((await getMe(zzp)).mutableGroups).not.toContain("change");
  });

  it("audit log never contains secrets", async () => {
    const admin = await createAdmin();
    const zzp = await createZzp();
    await login(zzp.email, PASSWORD);
    const { inviteUser } = await import("@/server/services/users");
    await inviteUser(admin, { email: "n@x.nl", name: "N", role: "zzp", functions: ["vig"] });
    const raw = JSON.stringify(await AuditLog.find({}).lean());
    expect(raw).not.toMatch(/passwordHash|tokenHash|\$2[aby]\$/);
    const page = await listAuditLog(admin, { pageSize: 1 });
    expect(page.items).toHaveLength(1);
    expect(page.total).toBeGreaterThanOrEqual(2);
  });
});

describe.skipIf(!HAS_DB)("privacy (B-DSR) and retention", () => {
  useTestDb("privacy");

  it("own-data export, deletion request, admin deletion keeps fiscal data unlinked", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const zzp = await createZzp(["vig"], { bigNumber: "12345678901" }, { phone: "0612345678" });
    const date = inDays(1);
    const mk = async (d: string) => (await createShifts(planner, { institutionId: inst.id, departmentId: inst.deptId, date: d, start: "07:00", end: "15:00", breakMin: 30, function: "vig", rateCents: 4500 })).shifts[0];
    const worked = await mk(date);
    const future = await mk(inDays(5));
    await signUp(zzp, worked.id);
    await confirmPlacement(admin, worked.id, zzp.profileId);
    await signUp(zzp, future.id);
    await confirmPlacement(admin, future.id, zzp.profileId);
    setNow(new Date(amsterdamToUtc(date, "16:00").getTime()));
    await submitHours(zzp, worked.id, { start: "07:00", end: "15:00", breakMin: 30 });
    await approveHours(planner, worked.id);

    const data = await exportMyData(zzp);
    expect(data.account.email).toBe(zzp.email);
    expect(data.zzpProfile?.kvkNumber).toBe("12345678");
    expect(data.opdrachten).toHaveLength(2);
    expect(data.opdrachten[0].hours?.workedMinutes).toBe(450);
    expect(JSON.stringify(data)).not.toMatch(/passwordHash|bigCheckedBy/);

    await expectAppError(requestDeletion(admin), "rule", "errors.deletion.admin");
    const req = await requestDeletion(zzp);
    expect((await requestDeletion(zzp)).requestedAt).toBe(req.requestedAt);
    expect(await Notification.countDocuments({ user: admin.id, type: "deletionRequest" })).toBe(1);
    const reqs = await listDeletionRequests(admin);
    expect(reqs).toEqual([expect.objectContaining({ userId: zzp.id, fiscalOpdrachten: 1 })]);
    await withdrawDeletionRequest(zzp);
    expect(await listDeletionRequests(admin)).toEqual([]);
    await requestDeletion(zzp);

    const res = await runDeletion(admin, zzp.id);
    expect(res.fiscalKept).toBe(1);
    expect(await User.findById(zzp.id)).toBeNull();
    expect(await Session.countDocuments({ user: zzp.id })).toBe(0);
    expect(await Notification.countDocuments({ user: zzp.id })).toBe(0);
    const prof = await ZzpProfile.findById(zzp.profileId).lean();
    expect(prof).toMatchObject({ user: null, phone: "", kvkNumber: "12345678", unavailable: [] });
    expect(prof?.anonymisedAt).toBeTruthy();
    expect(prof?.checks?.bigNumber ?? null).toBeNull();
    const fut = await Shift.findById(future.id).lean();
    expect(fut).toMatchObject({ status: "open", placement: null });
    const kept = await getShift(admin, worked.id);
    expect(kept.placement?.zzpProfileId).toBe(zzp.profileId);
    await expectAppError(login(zzp.email, PASSWORD), "unauthenticated");
    expect(await AuditLog.countDocuments({ action: "privacy.user_erased" })).toBe(1);
  });

  it("retention: applies every period from the table", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const zzp = await createZzp(["vig"]);
    const z = zzp.profileId;
    const mkOld = (date: string, extra: Record<string, unknown> = {}) =>
      Shift.create({ institution: inst.id, department: inst.deptId, departmentName: "Zon", date, start: "07:00", end: "15:00", breakMin: 0, ...shiftInstants(date, "07:00", "15:00"), function: "vig", status: "open", ...extra });
    const y = Number(today().slice(0, 4));
    const hours = (invoicedAt: Date | null) => ({ start: "07:00", end: "15:00", breakMin: 0, submittedAt: new Date(), status: "approved", invoicedAt });
    const fiscalOld = await mkOld(`${y - 9}-03-01`, { status: "placed", placement: { zzp: z, at: new Date(), via: "signup" }, hours: hours(new Date(`${y - 9}-04-01`)) });
    const fiscalKeep = await mkOld(`${y - 7}-12-15`, { status: "placed", placement: { zzp: z, at: new Date(), via: "signup" }, hours: hours(new Date(`${y - 7}-12-20`)) });
    const emptyOld = await mkOld(`${y - 2}-01-10`);
    const emptyRecent = await mkOld(inDays(-30));
    const withSignups = await mkOld(inDays(-120), { status: "placed", placement: { zzp: z, at: new Date(), via: "signup" }, hours: hours(null), signups: [{ zzp: z, status: "confirmed", at: new Date() }, { zzp: admin.id, status: "declined", at: new Date() }] });
    await ZzpProfile.updateOne({ _id: z }, { $set: { unavailable: [inDays(-200), inDays(10)] } });
    await Notification.create({ user: zzp.id, type: "paid", params: {}, createdAt: new Date(Date.now() - 100 * 86_400_000) });
    await Notification.create({ user: zzp.id, type: "paid", params: {} });
    await AuditLog.create({ actorRole: "system", action: "old", entity: "x", createdAt: new Date(Date.now() - 800 * 86_400_000) });
    await AuditLog.create({ actorRole: "system", action: "old.fiscal", entity: "shift", fiscal: true, createdAt: new Date(Date.now() - 800 * 86_400_000) });
    await Token.create({ type: "reset", tokenHash: "used", user: zzp.id, expiresAt: new Date(Date.now() + 3_600_000), usedAt: new Date() });
    const stale = await createZzp(["vig"]);
    await User.updateOne({ _id: stale.id }, { $set: { lastLoginAt: new Date(Date.now() - 800 * 86_400_000) } });
    const invited = await User.create({ email: "never@x.invalid", name: "Never", role: "planner", institution: inst.id, createdAt: new Date(Date.now() - 60 * 86_400_000) });

    const r = await runRetention();
    expect(r.fiscalShiftsDeleted).toBe(1);
    expect(await Shift.exists({ _id: fiscalOld._id })).toBeNull();
    expect(await Shift.exists({ _id: fiscalKeep._id })).not.toBeNull();
    expect(await Shift.exists({ _id: emptyOld._id })).toBeNull();
    expect(await Shift.exists({ _id: emptyRecent._id })).not.toBeNull();
    expect((await Shift.findById(withSignups._id).lean())!.signups.map((s) => s.status)).toEqual(["confirmed"]);
    expect((await ZzpProfile.findById(z).lean())!.unavailable).toEqual([inDays(10)]);
    expect(await Notification.countDocuments({ user: zzp.id })).toBe(1);
    expect(await AuditLog.exists({ action: "old" })).toBeNull();
    expect(await AuditLog.exists({ action: "old.fiscal" })).not.toBeNull();
    expect(await Token.exists({ tokenHash: "used" })).toBeNull();
    expect(r.inactivityWarnings).toBe(1);
    expect(await Notification.countDocuments({ user: stale.id, type: "inactivity" })).toBe(1);
    expect(await User.exists({ _id: invited._id })).toBeNull();
    expect(await User.exists({ _id: stale.id })).not.toBeNull(); // warned first, erased 30 days later

    setNow(new Date(Date.now() + 31 * 86_400_000));
    const r2 = await runRetention();
    expect(r2.inactiveErased).toBe(1);
    expect(await User.exists({ _id: stale.id })).toBeNull();
    expect(await User.exists({ _id: admin.id })).not.toBeNull();
  });

  it("maybeRunRetention runs at most once per 24 hours", async () => {
    await createAdmin();
    const first = await maybeRunRetention();
    expect(first).not.toBeNull();
    expect(await maybeRunRetention()).toBeNull();
    setNow(new Date(Date.now() + 25 * 3_600_000));
    expect(await maybeRunRetention()).not.toBeNull();
    const s = await Setting.findOne({ key: "retention" }).lean();
    expect(s?.value).toBeTruthy();
  });
});
