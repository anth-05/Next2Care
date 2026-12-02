import { describe, expect, it } from "vitest";
import { Notification, Shift } from "@/models";
import { amsterdamToUtc } from "@/server/rules";
import {
  acceptOffer,
  cancelOwnPlacement,
  confirmPlacement,
  declineOffer,
  declineSignup,
  listOfferCandidates,
  offerShift,
  signUp,
  unplace,
  withdrawOffer,
  withdrawSignup,
} from "@/server/services/placements";
import { updateSettings } from "@/server/services/settings";
import { createShifts, getShift, listMyOpdrachten, listOpenForZzp, updateShift } from "@/server/services/shifts";
import { setAvailability, updateZzpChecks } from "@/server/services/zzp";
import { createAdmin, createInstitution, createPlanner, createZzp, expectAppError, HAS_DB, inDays, setNow, useTestDb } from "./helpers";

async function world() {
  const admin = await createAdmin();
  const inst = await createInstitution();
  const planner = await createPlanner(inst.id);
  const mk = async (over: Record<string, unknown> = {}) =>
    (
      await createShifts(planner, {
        institutionId: inst.id,
        departmentId: inst.deptId,
        date: inDays(3),
        start: "07:00",
        end: "15:00",
        breakMin: 30,
        function: "vig",
        rateCents: 4500,
        ...over,
      })
    ).shifts[0];
  return { admin, inst, planner, mk };
}

describe.skipIf(!HAS_DB)("sign-ups and plaatsing bevestigen (D1, B-DBA-1/3)", () => {
  useTestDb("placements");

  it("happy flow: sign up with own rate → confirm placement → others declined and notified", async () => {
    const { admin, planner, mk } = await world();
    const a = await createZzp(["vig"], {}, { ownRateCents: 4800 });
    const b = await createZzp(["vig"]);
    const s = await mk();
    const mine = await signUp(a, s.id);
    expect(mine.mySignup).toMatchObject({ status: "pending", rateCents: 4800 });
    expect(mine.displayStatus).toBe("aangemeld");
    expect((await signUp(a, s.id)).mySignup?.status).toBe("pending"); // idempotent
    await signUp(b, s.id, { rateCents: 4600 });
    expect(await Notification.countDocuments({ user: admin.id, type: "signup" })).toBe(2);
    expect(await Notification.countDocuments({ user: planner.id, type: "signup" })).toBe(2);

    const adminView = await getShift(admin, s.id);
    expect(adminView.signups.map((x) => x.status)).toEqual(["pending", "pending"]);

    const placed = await confirmPlacement(admin, s.id, a.profileId);
    expect(placed.shift).toMatchObject({ status: "placed", displayStatus: "geplaatst" });
    expect(placed.shift.placement).toMatchObject({ zzpProfileId: a.profileId, agreedRateCents: 4800, via: "signup", termsVersion: "2026-12-concept" });
    expect(placed.shift.signups.find((x) => x.zzpProfileId === b.profileId)?.status).toBe("declined");
    expect(await Notification.countDocuments({ user: a.id, type: "placed" })).toBe(1);
    expect(await Notification.countDocuments({ user: b.id, type: "notPlaced" })).toBe(1);
    expect(await Notification.countDocuments({ user: planner.id, type: "placedPlanner" })).toBe(1);
    // idempotent double confirm
    expect((await confirmPlacement(admin, s.id, a.profileId)).shift.status).toBe("placed");
    // zzp A now sees arrival info; zzp B can no longer see the opdracht
    const aView = await getShift(a, s.id);
    expect(aView.departmentInfo?.arrivalInfo).toBe("Hoofdingang");
    expect(aView.signups).toEqual([]);
    const bView = await getShift(b, s.id);
    expect(bView.placement).toBeNull();
    expect((await listMyOpdrachten(a)).map((x) => x.id)).toEqual([s.id]);
    await expectAppError(signUp(b, s.id), "rule", "errors.signup.declined");
  });

  it("withdraw, re-sign up, decline with a fixed reason", async () => {
    const { admin, mk } = await world();
    const a = await createZzp(["vig"]);
    const s = await mk();
    await signUp(a, s.id);
    expect((await withdrawSignup(a, s.id)).mySignup?.status).toBe("withdrawn");
    expect((await withdrawSignup(a, s.id)).mySignup?.status).toBe("withdrawn");
    expect((await signUp(a, s.id)).mySignup?.status).toBe("pending");
    await expectAppError(declineSignup(admin, s.id, a.profileId, { reasonCode: "vrije tekst" }), "validation");
    const d = await declineSignup(admin, s.id, a.profileId, { reasonCode: "fit" });
    expect(d.signups[0].status).toBe("declined");
    const n = await Notification.findOne({ user: a.id, type: "notPlaced" }).lean();
    expect(n?.params).toMatchObject({ reason: "fit" });
    await expectAppError(confirmPlacement(admin, s.id, a.profileId), "rule", "errors.signup.notPending");
  });

  it("blocks sign-up on unavailable days, other functions, started opdrachten and overlaps across midnight", async () => {
    const { admin, mk } = await world();
    const z = await createZzp(["vig"]);
    const night = await mk({ date: inDays(3), start: "23:00", end: "07:00", breakMin: 0 });
    const morning = await mk({ date: inDays(4), start: "06:00", end: "14:00" });
    const later = await mk({ date: inDays(4), start: "07:00", end: "15:00" });
    await signUp(z, night.id);
    await confirmPlacement(admin, night.id, z.profileId);
    await expectAppError(signUp(z, morning.id), "rule", "errors.shift.overlap");
    expect((await signUp(z, later.id)).mySignup?.status).toBe("pending"); // touching end is fine

    const other = await mk({ date: inDays(5), function: "helpende" });
    await expectAppError(signUp(z, other.id), "not_found"); // not visible: function does not match
    const away = await mk({ date: inDays(6) });
    await setAvailability(z, { date: inDays(6), unavailable: true });
    await expectAppError(signUp(z, away.id), "rule", "errors.shift.unavailable");
    await expectAppError(setAvailability(z, { date: inDays(3), unavailable: true }), "rule", "zzp.avail.locked");
    const open = await listOpenForZzp(z);
    expect(open.find((s) => s.id === morning.id)?.blockedReason).toBe("overlap");

    const soon = await mk({ date: inDays(7) });
    setNow(new Date(amsterdamToUtc(inDays(7), "07:05").getTime()));
    await expectAppError(signUp(z, soon.id), "rule", "errors.shift.started");
  });

  it("BIG gate: verpleegkundige needs a registered check within 12 months (B-CHK-4)", async () => {
    const { admin, mk } = await world();
    const nurse = await createZzp(["verpleegkundige"]);
    const s = await mk({ function: "verpleegkundige" });
    await signUp(nurse, s.id); // sign-up is allowed, Next2Care arranges the check
    await expectAppError(confirmPlacement(admin, s.id, nurse.profileId), "rule", "errors.big.missing");
    await updateZzpChecks(admin, nurse.profileId, { bigResult: "restriction", bigCheckedAt: new Date() });
    await expectAppError(confirmPlacement(admin, s.id, nurse.profileId), "rule", "errors.big.notRegistered");
    await updateZzpChecks(admin, nurse.profileId, { bigResult: "registered", bigCheckedAt: new Date(Date.now() - 400 * 86_400_000) });
    await expectAppError(confirmPlacement(admin, s.id, nurse.profileId), "rule", "errors.big.expired");
    await expectAppError(offerShift(admin, s.id, { zzpProfileId: nurse.profileId }), "rule", "errors.big.expired");
    await updateZzpChecks(admin, nurse.profileId, { bigResult: "registered", bigCheckedAt: new Date() });
    const ok = await confirmPlacement(admin, s.id, nurse.profileId);
    expect(ok.shift.status).toBe("placed");
    const planner = await createPlanner(ok.shift.institutionId);
    const pv = await getShift(planner, s.id);
    expect(pv.placement?.bigCheckedAt).toBeTruthy();
    expect(pv.placement?.adminChecks).toBeNull(); // planner sees the date only
  });
});

describe.skipIf(!HAS_DB)("aanbieden (D1, B-DBA-2): the zzp'er takes the last step", () => {
  useTestDb("offers");

  it("offer → accept → placed with offered rate; other pending sign-ups declined", async () => {
    const { admin, planner, mk } = await world();
    const z = await createZzp(["vig"], {}, { ownRateCents: 5200 });
    const other = await createZzp(["vig"]);
    const s = await mk();
    await signUp(other, s.id);
    const offered = await offerShift(admin, s.id, { zzpProfileId: z.profileId, rateCents: 5000 });
    expect(offered.shift).toMatchObject({ status: "offered", displayStatus: "aangeboden" });
    expect(offered.shift.offer).toMatchObject({ zzpProfileId: z.profileId, rateCents: 5000, expired: false });
    expect(await Notification.countDocuments({ user: z.id, type: "offer" })).toBe(1);
    // the offer alone does not place anyone
    expect((await Shift.findById(s.id).lean())!.placement).toBeNull();
    // other zzp'ers do not see someone else's offer
    expect((await getShift(other, s.id)).offer).toBeNull();
    await expectAppError(acceptOffer(other, s.id), "rule", "zzp.offer.expired");
    await expectAppError(confirmPlacement(admin, s.id, other.profileId), "rule", "errors.shift.offerPending");

    const accepted = await acceptOffer(z, s.id);
    expect(accepted).toMatchObject({ status: "placed" });
    expect(accepted.placement).toMatchObject({ agreedRateCents: 5000, via: "offer" });
    expect(accepted.departmentInfo?.address).toBe("Teststraat 1");
    expect((await acceptOffer(z, s.id)).status).toBe("placed"); // idempotent
    expect(await Notification.countDocuments({ user: planner.id, type: "offerAccepted" })).toBe(1);
    expect(await Notification.countDocuments({ user: other.id, type: "notPlaced" })).toBe(1);
  });

  it("decline, withdraw and expiry return the opdracht to open", async () => {
    const { admin, mk } = await world();
    const z = await createZzp(["vig"]);
    const s = await mk();
    await offerShift(admin, s.id, { zzpProfileId: z.profileId });
    const declined = await declineOffer(z, s.id);
    expect(declined.status).toBe("open");
    expect(await Notification.countDocuments({ user: admin.id, type: "offerDeclined" })).toBe(1);
    await offerShift(admin, s.id, { zzpProfileId: z.profileId });
    expect((await withdrawOffer(admin, s.id)).status).toBe("open");
    expect(await Notification.countDocuments({ user: z.id, type: "offerWithdrawn" })).toBe(1);
    await offerShift(admin, s.id, { zzpProfileId: z.profileId, validHours: 1 });
    setNow(new Date(Date.now() + 2 * 3_600_000));
    await expectAppError(acceptOffer(z, s.id), "rule", "zzp.offer.expired");
    expect((await getShift(admin, s.id)).status).toBe("open");
  });

  it("offer checks: function, unavailable, overlap; candidates explain why", async () => {
    const { admin, mk } = await world();
    const z = await createZzp(["vig"]);
    const h = await createZzp(["helpende"]);
    const s1 = await mk();
    const s2 = await mk({ start: "14:00", end: "22:00" });
    await expectAppError(offerShift(admin, s1.id, { zzpProfileId: h.profileId }), "rule", "errors.shift.functionMismatch");
    await offerShift(admin, s1.id, { zzpProfileId: z.profileId });
    await expectAppError(offerShift(admin, s2.id, { zzpProfileId: z.profileId }), "rule", "errors.shift.overlap");
    const cands = await listOfferCandidates(admin, s2.id);
    expect(cands.find((c) => c.zzpProfileId === z.profileId)?.blockedReason).toBe("overlap");
    expect(cands.find((c) => c.zzpProfileId === h.profileId)?.blockedReason).toBe("function");
    const s3 = await mk({ date: inDays(8) });
    await setAvailability(z, { date: inDays(8), unavailable: true });
    await expectAppError(offerShift(admin, s3.id, { zzpProfileId: z.profileId }), "rule", "errors.shift.unavailable");
  });

  it("unplace (admin) and cancel own placement (zzp) reopen the opdracht; edits check the placed zzp'er", async () => {
    const { admin, planner, mk } = await world();
    const z = await createZzp(["vig"]);
    const watcher = await createZzp(["vig"]);
    const s = await mk();
    const clash = await mk({ date: inDays(4) });
    await signUp(z, s.id);
    await confirmPlacement(admin, s.id, z.profileId);
    await signUp(z, clash.id);
    await confirmPlacement(admin, clash.id, z.profileId);
    await expectAppError(updateShift(planner, s.id, { date: inDays(4) }), "rule", "errors.shift.personOverlap");

    const reopened = await unplace(admin, s.id);
    expect(reopened).toMatchObject({ status: "open", placement: null });
    expect(await Notification.countDocuments({ user: z.id, type: "unplaced" })).toBe(1);
    expect(await Notification.countDocuments({ user: watcher.id, type: "newOpdracht" })).toBeGreaterThanOrEqual(1);

    await updateSettings(admin, { freeCancelHours: 24 * 30 });
    await expectAppError(cancelOwnPlacement(z, clash.id, { reasonCode: "expired" }), "validation", "cancel.reason.error");
    const c = await cancelOwnPlacement(z, clash.id, { reasonCode: "personal" });
    expect(c).toMatchObject({ status: "open", late: true });
    expect(await Notification.countDocuments({ user: planner.id, type: "cancelled" })).toBe(1);
    await expectAppError(cancelOwnPlacement(z, clash.id, { reasonCode: "personal" }), "rule", "errors.shift.notYours");
  });
});
