import { describe, expect, it } from "vitest";
import { AuditLog, Notification } from "@/models";
import { amsterdamToUtc } from "@/server/rules";
import { approveHours, exportHoursCsv, listHoursAdmin, listMyHours, markInvoiced, markPaid, returnHours, submitHours } from "@/server/services/hours";
import { confirmPlacement, signUp } from "@/server/services/placements";
import { cancelShift, createShifts } from "@/server/services/shifts";
import { createAdmin, createInstitution, createPlanner, createZzp, expectAppError, HAS_DB, inDays, setNow, useTestDb } from "./helpers";

async function placedWorld() {
  const admin = await createAdmin();
  const inst = await createInstitution();
  const planner = await createPlanner(inst.id);
  const zzp = await createZzp(["vig"]);
  const date = inDays(2);
  const { shifts } = await createShifts(planner, { institutionId: inst.id, departmentId: inst.deptId, date, start: "07:00", end: "15:00", breakMin: 30, function: "vig", rateCents: 4250 });
  await signUp(zzp, shifts[0].id);
  await confirmPlacement(admin, shifts[0].id, zzp.profileId);
  return { admin, inst, planner, zzp, id: shifts[0].id, date };
}

describe.skipIf(!HAS_DB)("urenverantwoording (B-DBA-8)", () => {
  useTestDb("hours");

  it("submit only after the start; approve; invoiced/paid; zzp sees payment status", async () => {
    const { admin, planner, zzp, id, date } = await placedWorld();
    await expectAppError(submitHours(zzp, id, { start: "07:00", end: "15:00", breakMin: 30 }), "rule", "form.hours.error.future");
    setNow(new Date(amsterdamToUtc(date, "15:10").getTime()));
    await expectAppError(submitHours(zzp, id, { start: "07:00", end: "07:00", breakMin: 0 }), "validation", "form.hours.error.same");
    await expectAppError(submitHours(zzp, id, { start: "07:00", end: "20:00", breakMin: 0 }), "validation", "form.hours.error.tooLong");
    await expectAppError(submitHours(zzp, id, { start: "07:00", end: "08:00", breakMin: 60 }), "validation", "form.hours.error.break");
    const s = await submitHours(zzp, id, { start: "07:00", end: "15:30", breakMin: 30 });
    expect(s.hours).toMatchObject({ status: "submitted", workedMinutes: 480 });
    expect(s.displayStatus).toBe("urenIngediend");
    await submitHours(zzp, id, { start: "07:00", end: "15:30", breakMin: 30 }); // double submit
    expect(await Notification.countDocuments({ user: planner.id, type: "hoursSubmitted" })).toBe(1);
    await expectAppError(cancelShift(planner, id, { reasonCode: "expired" }), "rule", "cancel.blocked.hours");

    const ok = await approveHours(planner, id);
    expect(ok.hours?.status).toBe("approved");
    expect((await approveHours(planner, id)).hours?.status).toBe("approved");
    expect(await Notification.countDocuments({ user: zzp.id, type: "hoursApproved" })).toBe(1);
    await expectAppError(submitHours(zzp, id, { start: "07:00", end: "15:00", breakMin: 30 }), "rule", "errors.hours.locked");

    const inv = await markInvoiced(admin, [id]);
    expect(inv).toEqual({ updated: 1, skipped: 0 });
    expect((await markInvoiced(admin, [id])).updated).toBe(0);
    const paid = await markPaid(admin, [id]);
    expect(paid.updated).toBe(1);
    const mine = await listMyHours(zzp, { month: date.slice(0, 7) });
    expect(mine.items[0].displayStatus).toBe("betaald");
    expect(mine.items[0].hours?.paidAt).toBeTruthy();
    expect(mine.totals).toMatchObject({ workedMinutes: 480, amountCents: 34000 });
    expect(await Notification.countDocuments({ user: zzp.id, type: "paid" })).toBe(1);
    expect(await AuditLog.countDocuments({ fiscal: true })).toBeGreaterThanOrEqual(4);
  });

  it("return with note → resubmit → approve by admin; mark refuses unapproved lines", async () => {
    const { admin, planner, zzp, id, date } = await placedWorld();
    setNow(new Date(amsterdamToUtc(date, "16:00").getTime()));
    await submitHours(zzp, id, { start: "07:00", end: "16:00", breakMin: 30 });
    await expectAppError(returnHours(planner, id, { note: "" }), "validation");
    const r = await returnHours(planner, id, { note: "Eindtijd was 15:00 volgens de afspraak." });
    expect(r.hours).toMatchObject({ status: "returned", returnNote: "Eindtijd was 15:00 volgens de afspraak." });
    expect(r.displayStatus).toBe("teruggestuurd");
    expect((await markInvoiced(admin, [id])).updated).toBe(0);
    await expectAppError(approveHours(planner, id), "rule", "errors.hours.notSubmitted");
    const again = await submitHours(zzp, id, { start: "07:00", end: "15:00", breakMin: 30 });
    expect(again.hours?.status).toBe("submitted");
    expect((await approveHours(admin, id)).hours?.status).toBe("approved");
    const list = await listHoursAdmin(admin, { month: date.slice(0, 7) });
    expect(list.totals.lines).toBe(1);
    expect(list.items[0].hours?.workedMinutes).toBe(450);
  });

  it("CSV export: admin only, semicolon, BOM, Dutch decimals, audited (B-SEC-8)", async () => {
    const { admin, planner, zzp, id, date } = await placedWorld();
    setNow(new Date(amsterdamToUtc(date, "16:00").getTime()));
    await submitHours(zzp, id, { start: "07:00", end: "15:00", breakMin: 30 });
    await approveHours(planner, id);
    const csv = await exportHoursCsv(admin, date.slice(0, 7));
    expect(csv.filename).toBe(`next2care-uren-${date.slice(0, 7)}.csv`);
    expect(csv.content.startsWith("﻿\"Datum\";\"Zorginstelling\"")).toBe(true);
    expect(csv.content).toContain('"7,50";"42,50";"318,75";"akkoord"');
    expect(csv.content).toContain('"12345678"');
    expect(csv.content).not.toContain("@test.invalid"); // no e-mail addresses
    expect(csv.rows).toBe(1);
    expect(await AuditLog.countDocuments({ action: "export.hours_csv", fiscal: true })).toBe(1);
    await expectAppError(exportHoursCsv(planner, date.slice(0, 7)), "forbidden");
    await expectAppError(exportHoursCsv(zzp, date.slice(0, 7)), "forbidden");
    await expectAppError(exportHoursCsv(admin, "2026-13"), "validation");
  });
});
