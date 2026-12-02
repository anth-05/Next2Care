import { describe, expect, it } from "vitest";
import { Notification } from "@/models";
import { amsterdamToUtc } from "@/server/rules";
import { listAuditLog } from "@/server/services/auditLog";
import { adminOverview, plannerOverview, zzpOverview } from "@/server/services/dashboard";
import { approveHours, exportHoursCsv, listHoursAdmin, markPaid, returnHours, submitHours } from "@/server/services/hours";
import { addDepartment, createInstitution as createInst, getInstitution, listInstitutions, updateInstitution } from "@/server/services/institutions";
import {
  acceptOffer,
  cancelOwnPlacement,
  confirmPlacement,
  declineSignup,
  listOfferCandidates,
  offerShift,
  signUp,
  unplace,
  withdrawSignup,
} from "@/server/services/placements";
import { exportUserData, listDeletionRequests, runDeletion } from "@/server/services/privacy";
import { getSettings, updateSettings } from "@/server/services/settings";
import { cancelShift, createShifts, getShift, listInstitutionShifts, listMyOpdrachten, listOpenForZzp, listPlannerWeek, listShiftsAdmin, updateShift } from "@/server/services/shifts";
import { createResetLink, deactivateUser, getUser, inviteUser, listUsers, updateUser } from "@/server/services/users";
import { getZzpProfile, listZzps, setAvailability, updateZzpChecks, updateZzpProfile } from "@/server/services/zzp";
import { listMarkRead } from "./accessHelpers";
import { createAdmin, createInstitution, createPlanner, createZzp, expectAppError, HAS_DB, inDays, setNow, useTestDb } from "./helpers";

/**
 * Access-control matrix (B-SEC-2, brief success item 2): no role can read or change another's data.
 * "forbidden" = role not allowed; "not_found" = object outside the actor's scope (existence not revealed).
 */
describe.skipIf(!HAS_DB)("access-control matrix", () => {
  useTestDb("access");

  async function world() {
    const admin = await createAdmin();
    const instA = await createInstitution("A");
    const instB = await createInstitution("B");
    const plannerA = await createPlanner(instA.id);
    const plannerB = await createPlanner(instB.id);
    const zzp1 = await createZzp(["vig"]);
    const zzp2 = await createZzp(["vig"]);
    const mk = async (planner: typeof plannerA, inst: typeof instA, over: Record<string, unknown> = {}) =>
      (await createShifts(planner, { institutionId: inst.id, departmentId: inst.deptId, date: inDays(2), start: "07:00", end: "15:00", breakMin: 30, function: "vig", rateCents: 4500, ...over })).shifts[0];
    const shiftB = await mk(plannerB, instB);
    const shiftA = await mk(plannerA, instA);
    return { admin, instA, instB, plannerA, plannerB, zzp1, zzp2, shiftA, shiftB, mk };
  }

  it("planner A cannot read or change institution B", async () => {
    const { plannerA, instA, instB, shiftB, zzp1 } = await world();
    await expectAppError(getShift(plannerA, shiftB.id), "not_found");
    await expectAppError(updateShift(plannerA, shiftB.id, { breakMin: 0 }), "not_found");
    await expectAppError(cancelShift(plannerA, shiftB.id, { reasonCode: "expired" }), "not_found");
    await expectAppError(approveHours(plannerA, shiftB.id), "not_found");
    await expectAppError(returnHours(plannerA, shiftB.id, { note: "x" }), "not_found");
    await expectAppError(createShifts(plannerA, { institutionId: instB.id, departmentId: instB.deptId, date: inDays(3), start: "07:00", end: "15:00", function: "vig" }), "forbidden");
    await expectAppError(createShifts(plannerA, { institutionId: instA.id, departmentId: instB.deptId, date: inDays(3), start: "07:00", end: "15:00", function: "vig" }), "validation");
    await expectAppError(listPlannerWeek(plannerA, { institutionId: instB.id }).then((w) => {
      if (w.shifts.some((s) => s.institutionId === instB.id)) throw new Error("leak");
      throw Object.assign(new Error("ok"), { code: "forbidden" });
    }), "forbidden");
    await expectAppError(listInstitutionShifts(plannerA, { from: inDays(0), to: inDays(9), institutionId: instB.id }).then((l) => {
      if (l.some((s) => s.institutionId === instB.id)) throw new Error("leak");
      throw Object.assign(new Error("ok"), { code: "forbidden" });
    }), "forbidden");
    await expectAppError(getInstitution(plannerA, instB.id), "forbidden");
    expect((await listInstitutions(plannerA)).map((i) => i.id)).toEqual([instA.id]);
    // a planner passing another institutionId still gets their own institution
    expect(await plannerOverview(plannerA, { institutionId: instB.id, weekOf: inDays(2) })).toEqual(await plannerOverview(plannerA, { weekOf: inDays(2) }));
    // planner is not admin
    await expectAppError(listUsers(plannerA), "forbidden");
    await expectAppError(inviteUser(plannerA, { email: "x@x.nl", name: "X", role: "planner", institutionId: instA.id }), "forbidden");
    await expectAppError(updateInstitution(plannerA, instA.id, { name: "Hack" }), "forbidden");
    await expectAppError(addDepartment(plannerA, instA.id, { name: "Nieuw" }), "forbidden");
    await expectAppError(createInst(plannerA, { name: "Nieuw" }), "forbidden");
    await expectAppError(confirmPlacement(plannerA, shiftB.id, zzp1.profileId), "forbidden");
    await expectAppError(offerShift(plannerA, shiftB.id, { zzpProfileId: zzp1.profileId }), "forbidden");
    await expectAppError(listShiftsAdmin(plannerA), "forbidden");
    await expectAppError(listHoursAdmin(plannerA, { month: inDays(0).slice(0, 7) }), "forbidden");
    await expectAppError(markPaid(plannerA, [shiftB.id]), "forbidden");
    await expectAppError(listAuditLog(plannerA), "forbidden");
    await expectAppError(adminOverview(plannerA), "forbidden");
    await expectAppError(getZzpProfile(plannerA, zzp1.profileId), "forbidden");
    await expectAppError(listZzps(plannerA), "forbidden");
    await expectAppError(updateZzpChecks(plannerA, zzp1.profileId, { bigResult: "registered" }), "forbidden");
    await expectAppError(updateSettings(plannerA, { freeCancelHours: 1 }), "forbidden");
    await expectAppError(signUp(plannerA, shiftB.id), "forbidden");
    await expectAppError(exportUserData(plannerA, zzp1.id), "forbidden");
    await expectAppError(runDeletion(plannerA, zzp1.id), "forbidden");
    expect((await getSettings(plannerA)).freeCancelHours).toBe(48);
  });

  it("zzp'er sees only own data and open matching opdrachten, and cannot act as admin or planner", async () => {
    const { admin, instA, plannerA, zzp1, zzp2, shiftA, mk } = await world();
    // zzp2 placed on shiftA; zzp1 cannot see that placement
    await signUp(zzp2, shiftA.id);
    await confirmPlacement(admin, shiftA.id, zzp2.profileId);
    await expectAppError(getShift(zzp1, shiftA.id), "not_found");
    const nurseShift = await mk(plannerA, instA, { function: "verpleegkundige" });
    await expectAppError(getShift(zzp1, nurseShift.id), "not_found");
    expect((await listOpenForZzp(zzp1)).some((s) => s.id === shiftA.id)).toBe(false);
    expect(await listMyOpdrachten(zzp1)).toEqual([]);

    // another zzp's profile and actions
    await expectAppError(getZzpProfile(zzp1, zzp2.profileId), "forbidden");
    await expectAppError(updateZzpProfile(zzp1, zzp2.profileId, { phone: "0600000000" }), "forbidden");
    await expectAppError(updateZzpChecks(zzp1, zzp1.profileId, { bigResult: "registered", bigCheckedAt: new Date() }), "forbidden");
    setNow(new Date(amsterdamToUtc(inDays(2), "16:00").getTime()));
    await expectAppError(submitHours(zzp1, shiftA.id, { start: "07:00", end: "15:00", breakMin: 30 }), "not_found");
    await expectAppError(approveHours(zzp2, shiftA.id), "forbidden");
    await expectAppError(cancelOwnPlacement(zzp1, shiftA.id, { reasonCode: "personal" }), "not_found");
    await expectAppError(acceptOffer(zzp1, shiftA.id), "not_found");
    await expectAppError(withdrawSignup(zzp1, shiftA.id), "not_found");

    // admin and planner functions
    await expectAppError(createShifts(zzp1, { institutionId: instA.id, departmentId: instA.deptId, date: inDays(3), start: "07:00", end: "15:00", function: "vig" }), "forbidden");
    await expectAppError(updateShift(zzp2, shiftA.id, { breakMin: 0 }), "forbidden");
    await expectAppError(cancelShift(zzp2, shiftA.id, { reasonCode: "personal" }), "forbidden");
    await expectAppError(unplace(zzp2, shiftA.id), "forbidden");
    await expectAppError(declineSignup(zzp1, shiftA.id, zzp2.profileId, { reasonCode: "fit" }), "forbidden");
    await expectAppError(offerShift(zzp1, shiftA.id, { zzpProfileId: zzp1.profileId }), "forbidden");
    await expectAppError(listOfferCandidates(zzp1, shiftA.id), "forbidden");
    await expectAppError(listUsers(zzp1), "forbidden");
    await expectAppError(getUser(zzp1, zzp2.id), "forbidden");
    await expectAppError(updateUser(zzp1, zzp1.id, { email: "new@x.nl" }), "forbidden");
    await expectAppError(deactivateUser(zzp1, zzp2.id), "forbidden");
    await expectAppError(createResetLink(zzp1, zzp2.id), "forbidden");
    await expectAppError(listInstitutions(zzp1), "forbidden");
    await expectAppError(getInstitution(zzp1, instA.id), "forbidden");
    await expectAppError(listPlannerWeek(zzp1, { institutionId: instA.id }), "forbidden");
    await expectAppError(plannerOverview(zzp1, { institutionId: instA.id }), "forbidden");
    await expectAppError(adminOverview(zzp1), "forbidden");
    await expectAppError(exportHoursCsv(zzp1, inDays(0).slice(0, 7)), "forbidden");
    await expectAppError(listAuditLog(zzp1), "forbidden");
    await expectAppError(listDeletionRequests(zzp1), "forbidden");
    await expectAppError(listZzps(zzp1), "forbidden");
    // admin-only role checks also hold for planners acting on zzp availability
    await expectAppError(setAvailability(plannerA, { date: inDays(5), unavailable: true }), "forbidden");
    // own data works
    expect((await getZzpProfile(zzp1)).id).toBe(zzp1.profileId);
    expect((await getZzpProfile(zzp2)).checks.bigCheckedBy).toBeNull();
    expect((await zzpOverview(zzp2)).upcoming).toBe(0); // started already (clock moved)
  });

  it("notifications: each user reads and marks only their own", async () => {
    const { admin, plannerA, zzp1, instA } = await world();
    await createShifts(admin, { institutionId: instA.id, departmentId: instA.deptId, date: inDays(4), start: "07:00", end: "15:00", function: "vig" });
    const zzpNotif = await Notification.findOne({ user: zzp1.id }).lean();
    expect(zzpNotif).toBeTruthy();
    const marked = await listMarkRead(plannerA, [String(zzpNotif!._id)]);
    expect(marked).toBe(0);
    expect((await Notification.findById(zzpNotif!._id).lean())!.readAt).toBeNull();
  });
});
