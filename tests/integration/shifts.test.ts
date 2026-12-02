import { describe, expect, it } from "vitest";
import { AuditLog, Notification, Shift } from "@/models";
import { amsterdamToUtc } from "@/server/rules";
import { cancelShift, createShifts, getShift, listMyOpdrachten, listOpenForZzp, listPlannerWeek, listShiftsAdmin, updateShift } from "@/server/services/shifts";
import { setInstitutionActive, updateDepartment } from "@/server/services/institutions";
import { setAvailability } from "@/server/services/zzp";
import { createAdmin, createInstitution, createPlanner, createZzp, expectAppError, HAS_DB, inDays, setNow, today, useTestDb } from "./helpers";

describe.skipIf(!HAS_DB)("opdrachten: create, edit, cancel, lists (D4)", () => {
  useTestDb("shifts");

  const base = (inst: { id: string; deptId: string }, over: Record<string, unknown> = {}) => ({
    institutionId: inst.id,
    departmentId: inst.deptId,
    date: inDays(3),
    start: "07:00",
    end: "15:00",
    breakMin: 30,
    function: "vig" as const,
    rateCents: 4500,
    ...over,
  });

  it("planner creates opdrachten for their own institution; matching zzp'ers and Next2Care are notified, never the actor", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const vig = await createZzp(["vig"]);
    const helpende = await createZzp(["helpende"]);
    const away = await createZzp(["vig"]);
    await setAvailability(away, { date: inDays(3), unavailable: true });

    const res = await createShifts(planner, { ...base(inst), count: 3, notes: "Parkeren achter" });
    expect(res.shifts).toHaveLength(3);
    expect(res.shifts[0]).toMatchObject({ status: "open", displayStatus: "open", departmentName: "Zon", workedMinutes: 450, rateWarning: false });
    expect(res.rateNote).toBe(false);
    expect(await Notification.countDocuments({ user: admin.id, type: "newOpdracht" })).toBe(1);
    expect(await Notification.countDocuments({ user: vig.id, type: "newOpdracht" })).toBe(1);
    expect(await Notification.countDocuments({ user: helpende.id })).toBe(0);
    expect(await Notification.countDocuments({ user: away.id })).toBe(0);
    expect(await Notification.countDocuments({ user: planner.id })).toBe(0);
    expect(await AuditLog.countDocuments({ action: "shift.created" })).toBe(3);
  });

  it("refuses past dates, equal times, > 12 h, break >= duration, unknown/archived departments", async () => {
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    await expectAppError(createShifts(planner, base(inst, { date: inDays(-1) })), "validation", "form.opdracht.error.past");
    await expectAppError(createShifts(planner, base(inst, { start: "08:00", end: "08:00" })), "validation", "form.opdracht.error.same");
    await expectAppError(createShifts(planner, base(inst, { start: "07:00", end: "19:30" })), "validation", "form.opdracht.error.tooLong");
    await expectAppError(createShifts(planner, base(inst, { start: "15:00", end: "14:00" })), "validation", "form.opdracht.error.tooLong");
    await expectAppError(createShifts(planner, base(inst, { start: "07:00", end: "08:00", breakMin: 60 })), "validation", "form.opdracht.error.break");
    await expectAppError(createShifts(planner, base(inst, { departmentId: "a".repeat(24) })), "validation", "form.opdracht.error.department");
    await expectAppError(createShifts(planner, base(inst, { notes: "x".repeat(201) })), "validation");
    const admin = await createAdmin();
    await updateDepartment(admin, inst.id, inst.deptId, { active: false });
    await expectAppError(createShifts(planner, base(inst)), "validation", "form.opdracht.error.department");
    await setInstitutionActive(admin, inst.id, false);
    await expectAppError(createShifts(planner, base(inst, { departmentId: inst.dept2Id })), "not_found");
    // today itself and overnight are fine
    await setInstitutionActive(admin, inst.id, true);
    const ok = await createShifts(planner, base(inst, { departmentId: inst.dept2Id, date: today(), start: "23:00", end: "07:00", breakMin: 0 }));
    expect(ok.shifts[0].overnight).toBe(true);
  });

  it("rate at or below the threshold: legal warning for admin, neutral note for planner, never blocked (B-DBA-7, D7)", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const p = await createShifts(planner, base(inst, { rateCents: 3800 }));
    expect(p).toMatchObject({ rateNote: true, rateWarning: false, thresholdCents: 3800 });
    expect(p.shifts[0].rateWarning).toBe(false);
    const a = await createShifts(admin, base(inst, { rateCents: 3500 }));
    expect(a).toMatchObject({ rateNote: false, rateWarning: true });
    expect(a.shifts[0].rateWarning).toBe(true);
    const high = await createShifts(admin, base(inst, { rateCents: 3801 }));
    expect(high.rateWarning).toBe(false);
    const adminView = await getShift(admin, p.shifts[0].id);
    expect(adminView.rateWarning).toBe(true);
  });

  it("edits re-validate and notify; function locked once someone is involved", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const zzp = await createZzp(["vig"]);
    const { shifts } = await createShifts(planner, base(inst));
    const id = shifts[0].id;
    const edited = await updateShift(planner, id, { start: "08:00", end: "16:00", departmentId: inst.dept2Id });
    expect(edited.shift).toMatchObject({ start: "08:00", end: "16:00", departmentName: "Maan" });
    const doc = await Shift.findById(id).lean();
    expect(doc!.startsAt.toISOString()).toBe(amsterdamToUtc(inDays(3), "08:00").toISOString());
    await expectAppError(updateShift(planner, id, { end: "08:00" }), "validation", "form.opdracht.error.same");
    await expectAppError(updateShift(planner, id, { date: inDays(-2) }), "validation", "form.opdracht.error.past");

    const { signUp } = await import("@/server/services/placements");
    await signUp(zzp, id);
    await expectAppError(updateShift(planner, id, { function: "helpende" }), "rule", "errors.shift.functionLocked");
    await updateShift(admin, id, { breakMin: 45 });
    expect(await Notification.countDocuments({ user: zzp.id, type: "changed" })).toBe(1);
    expect(await Notification.countDocuments({ user: planner.id, type: "changed" })).toBe(1); // from the admin's edit
    expect(await Notification.countDocuments({ user: admin.id, type: "changed" })).toBe(1); // only from the planner's edit, not their own
  });

  it("cancel with a fixed reason per role, idempotent, not after hours (B-SEC-10)", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const zzp = await createZzp(["vig"]);
    const { shifts } = await createShifts(planner, { ...base(inst), count: 2 });
    await expectAppError(cancelShift(planner, shifts[0].id, { reasonCode: "personal" }), "validation", "cancel.reason.error");
    await expectAppError(cancelShift(planner, shifts[0].id, { reasonCode: "ziek" }), "validation");
    const { signUp } = await import("@/server/services/placements");
    await signUp(zzp, shifts[0].id);
    const c = await cancelShift(planner, shifts[0].id, { reasonCode: "expired" });
    expect(c).toMatchObject({ status: "cancelled", displayStatus: "geannuleerd", cancel: { reasonCode: "expired" } });
    expect(await Notification.countDocuments({ user: zzp.id, type: "cancelled" })).toBe(1);
    const again = await cancelShift(planner, shifts[0].id, { reasonCode: "expired" });
    expect(again.status).toBe("cancelled");
    expect(await Notification.countDocuments({ user: zzp.id, type: "cancelled" })).toBe(1);
    await cancelShift(admin, shifts[1].id, { reasonCode: "personal" });
    await expectAppError(updateShift(planner, shifts[0].id, { breakMin: 0 }), "rule", "errors.shift.cancelled");
    await Shift.updateOne({ _id: shifts[1].id }, { $set: { status: "placed", hours: { start: "07:00", end: "15:00", breakMin: 30, submittedAt: new Date(), status: "submitted" }, cancel: null } });
    await expectAppError(cancelShift(admin, shifts[1].id, { reasonCode: "double" }), "rule", "cancel.blocked.hours");
  });

  it("lists: planner week, zzp open (matching, not unavailable, no overlap), admin filters", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const zzp = await createZzp(["vig"]);
    await createShifts(planner, base(inst, { date: inDays(1) }));
    await createShifts(planner, base(inst, { date: inDays(2), function: "helpende" }));
    await createShifts(planner, base(inst, { date: inDays(4), urgent: true }));
    const week = await listPlannerWeek(planner, { weekOf: inDays(1) });
    expect(week.days).toHaveLength(7);
    expect(week.shifts.every((s) => s.date >= week.days[0] && s.date <= week.days[6])).toBe(true);

    await setAvailability(zzp, { date: inDays(4), unavailable: true });
    const open = await listOpenForZzp(zzp);
    expect(open.map((s) => s.function)).toEqual(["vig", "vig"]);
    expect(open.find((s) => s.date === inDays(4))?.blockedReason).toBe("unavailable");
    expect(open.find((s) => s.date === inDays(1))?.blockedReason).toBeNull();
    expect(open[0].signups).toEqual([]);
    expect(open[0].departmentInfo).toBeNull(); // arrival details only once offered/placed
    expect((await listOpenForZzp(zzp, { urgentOnly: true })).length).toBe(1);

    const all = await listShiftsAdmin(admin, { institutionId: inst.id, function: "vig" });
    expect(all.total).toBe(2);
    expect(await listMyOpdrachten(zzp)).toEqual([]);
  });

  it("past opdrachten disappear from the open list once started", async () => {
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const zzp = await createZzp(["vig"]);
    const { shifts } = await createShifts(planner, base(inst, { date: inDays(1) }));
    setNow(new Date(amsterdamToUtc(inDays(1), "07:30").getTime()));
    expect((await listOpenForZzp(zzp)).find((s) => s.id === shifts[0].id)).toBeUndefined();
  });
});
