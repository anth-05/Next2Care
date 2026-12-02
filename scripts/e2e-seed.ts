/**
 * Deterministic seed for the Playwright end-to-end tests (e2e/**). Test databases only.
 *
 *   ALLOW_DEMO_SEED=true MONGODB_URI=mongodb://localhost:27017 MONGODB_DB=n2c_e2e npm run e2e:seed
 *
 * - Refuses to run unless ALLOW_DEMO_SEED=true.
 * - Drops the database first, which it only does when the database name contains "e2e".
 * - Every account is @demo.invalid. The shared test password is E2E_PASSWORD (a default test-only
 *   value is used when it is not set). Never point this at production.
 * - Dates are relative to today in Europe/Amsterdam (T). Past opdrachten are created through the real
 *   services by moving the service clock back (setClock), so statuses, audit entries and notifications
 *   are exactly what the app itself would produce.
 * - Writes e2e/.output/seed.json (or E2E_SEED_FILE): account e-mails, ids and one-time invite links
 *   that the tests read. The file holds no secrets beyond test-only links for a throwaway database.
 */
import "./_env";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import mongoose from "mongoose";
import type { CareFunction } from "@/lib/constants";
import { connectDb } from "@/lib/db";
import { ALL_MODELS, User } from "@/models";
import { actorFromUser, type Actor } from "@/server/actor";
import { consumeToken, issueToken } from "@/server/auth";
import { setClock } from "@/server/clock";
import { getConfig } from "@/server/config";
import { hashPassword } from "@/server/password";
import { addDays, amsterdamToUtc, todayInAmsterdam } from "@/server/rules";
import { approveHours, markInvoiced, markPaid, returnHours, submitHours } from "@/server/services/hours";
import { createInstitution } from "@/server/services/institutions";
import { markRead, listNotifications } from "@/server/services/notifications";
import { confirmPlacement, declineSignup, offerShift, signUp } from "@/server/services/placements";
import { currentTermsVersion } from "@/server/services/settings";
import { cancelShift, createShifts } from "@/server/services/shifts";
import { inviteUser } from "@/server/services/users";
import { setAvailability, updateZzpChecks, updateZzpProfile } from "@/server/services/zzp";

export const DEFAULT_E2E_PASSWORD = "proefrit door de testomgeving 2026";
const PASSWORD = process.env.E2E_PASSWORD || DEFAULT_E2E_PASSWORD;
const OUT = resolve(process.env.E2E_SEED_FILE || "e2e/.output/seed.json");

type Shift = { id: string; date: string; start: string; end: string };

async function main() {
  if (!getConfig().allowDemoSeed) {
    console.error("Refusing to seed: set ALLOW_DEMO_SEED=true (test databases only).");
    process.exit(2);
  }
  const dbName = process.env.MONGODB_DB || "next2care";
  if (!/e2e/i.test(dbName)) {
    console.error(`Refusing to seed: MONGODB_DB must contain "e2e" (got "${dbName}"); this script drops the database.`);
    process.exit(2);
  }
  await connectDb();
  await mongoose.connection.dropDatabase();
  await Promise.all(ALL_MODELS.map((m) => m.syncIndexes()));
  setClock(null);

  const T = todayInAmsterdam(new Date());
  const day = (n: number) => addDays(T, n);
  /** Run fn with the service clock at an Amsterdam wall-clock moment. */
  const at = async <R>(date: string, time: string, fn: () => Promise<R>): Promise<R> => {
    setClock(amsterdamToUtc(date, time));
    try {
      return await fn();
    } finally {
      setClock(null);
    }
  };

  /* ---------------- accounts ---------------- */
  const termsVersion = await currentTermsVersion();
  const adminDoc = await User.create({
    email: "e2e-beheer@demo.invalid",
    name: "Ellen Beheer",
    role: "admin",
    passwordHash: await hashPassword(PASSWORD),
    termsAcceptedVersion: termsVersion,
    termsAcceptedAt: new Date(),
  });
  const admin = actorFromUser(adminDoc.toObject());

  const instA = await createInstitution(admin, {
    name: "Zorgcentrum Demohof",
    city: "Almere",
    departments: [
      { name: "Afdeling Zon", address: "Demolaan 1, 1300 AA Almere", arrivalInfo: "Hoofdingang, meld je bij de balie. Sleutelpas ligt bij de receptie.", contactName: "Marieke Demo", contactPhone: "+31 6 00000001" },
      { name: "Afdeling Maan", address: "Demolaan 1, 1300 AA Almere", arrivalInfo: "Ingang B, eerste verdieping, bel aan bij de teampost.", contactName: "Karim Demo", contactPhone: "+31 6 00000002" },
    ],
  });
  const instB = await createInstitution(admin, {
    name: "Woonzorg Proefhaven",
    city: "Lelystad",
    maxRateCents: 6000,
    departments: [
      { name: "Afdeling Duin", address: "Proefweg 12, 8200 AB Lelystad", arrivalInfo: "Parkeren achter het gebouw. Meld je bij de receptie.", contactName: "Ingrid Demo", contactPhone: "+31 6 00000003" },
      { name: "Afdeling Haven", address: "Proefweg 14, 8200 AB Lelystad", arrivalInfo: "Zij-ingang naast de fietsenstalling.", contactName: "Bas Demo", contactPhone: "+31 6 00000004" },
    ],
  });
  const deptA = { zon: instA.departments[0].id, maan: instA.departments[1].id };
  const deptB = { duin: instB.departments[0].id, haven: instB.departments[1].id };

  const tokenOf = (url: string) => new URL(url).pathname.split("/").pop() ?? "";
  const accepted = new Map<string, Actor>();
  /** Invite through the service, then accept the invite with the test password (terms acknowledged). */
  async function account(email: string, name: string, role: "planner" | "zzp", extra: { institutionId?: string; functions?: CareFunction[] } = {}) {
    const { inviteUrl } = await inviteUser(admin, { email, name, role, institutionId: extra.institutionId ?? null, functions: extra.functions ?? [] });
    const { actor } = await consumeToken("invite", tokenOf(inviteUrl), PASSWORD, { acceptTerms: true });
    accepted.set(email, actor);
    return actor;
  }

  const plannerA = await account("e2e-planner-demohof@demo.invalid", "Petra Visser", "planner", { institutionId: instA.id });
  const plannerB = await account("e2e-planner-proefhaven@demo.invalid", "Joost Mulder", "planner", { institutionId: instB.id });
  const sanne = await account("e2e-sanne@demo.invalid", "Sanne de Vries", "zzp", { functions: ["verpleegkundige", "vig"] });
  const mehmet = await account("e2e-mehmet@demo.invalid", "Mehmet Yilmaz", "zzp", { functions: ["verpleegkundige"] });
  const lotte = await account("e2e-lotte@demo.invalid", "Lotte Jansen", "zzp", { functions: ["vig", "helpende"] });
  const daan = await account("e2e-daan@demo.invalid", "Daan Bakker", "zzp", { functions: ["begeleider", "helpende"] });
  // Dedicated accounts for auth tests, so a lockout or a terms reset never touches the main accounts.
  await account("e2e-lockout@demo.invalid", "Iris Slot", "zzp", { functions: ["helpende"] });
  await account("e2e-wrongpw@demo.invalid", "Tom Fout", "zzp", { functions: ["helpende"] });
  const termsUser = await account("e2e-terms@demo.invalid", "Fleur Akkoord", "planner", { institutionId: instB.id });
  await User.updateOne({ _id: termsUser.id }, { $set: { termsAcceptedVersion: null, termsAcceptedAt: null } });

  const zp = (a: Actor) => a.zzpProfileId!;
  await updateZzpProfile(admin, zp(sanne), { ownRateCents: 4650, kvkNumber: "90000001", phone: "+31 6 10000001" });
  await updateZzpProfile(admin, zp(mehmet), { ownRateCents: 5000, kvkNumber: "90000002", phone: "+31 6 10000002" });
  await updateZzpProfile(admin, zp(lotte), { ownRateCents: 4200, kvkNumber: "90000003", phone: "+31 6 10000003" });
  await updateZzpProfile(admin, zp(daan), { ownRateCents: 3900, kvkNumber: "90000004", phone: "+31 6 10000004" });
  const monthsAgo = (m: number) => new Date(Date.now() - m * 30 * 86_400_000);
  await updateZzpChecks(admin, zp(sanne), { bigNumber: "19000000001", bigResult: "registered", bigCheckedAt: monthsAgo(2), vogSeenAt: monthsAgo(3), vogIssueDate: addDays(T, -100), kvkCheckedAt: monthsAgo(3), wtzaCheckedAt: monthsAgo(3), diplomaCheckedAt: monthsAgo(3) });
  // Mehmet: verpleegkundige WITHOUT a BIG check (BIG gate must block offer/placement).
  await updateZzpChecks(admin, zp(mehmet), { bigNumber: "19000000002", vogSeenAt: monthsAgo(1), kvkCheckedAt: monthsAgo(1) });
  await updateZzpChecks(admin, zp(lotte), { vogSeenAt: monthsAgo(5), vogIssueDate: addDays(T, -160), kvkCheckedAt: monthsAgo(5) });
  await updateZzpChecks(admin, zp(daan), { vogSeenAt: monthsAgo(7), kvkCheckedAt: monthsAgo(7) });
  await setAvailability(lotte, { date: day(6), unavailable: true });

  /* ---------------- opdrachten ---------------- */
  type NewShift = { planner: Actor; inst: string; dept: string; date: string; start: string; end: string; breakMin?: number; fn: CareFunction; rate?: number | null; urgent?: boolean; notes?: string };
  const create = async (s: NewShift): Promise<Shift> => {
    const { shifts } = await createShifts(s.planner, {
      institutionId: s.inst,
      departmentId: s.dept,
      date: s.date,
      start: s.start,
      end: s.end,
      breakMin: s.breakMin ?? 30,
      function: s.fn,
      rateCents: s.rate === undefined ? 4250 : s.rate,
      urgent: s.urgent ?? false,
      notes: s.notes ?? "",
    });
    return { id: shifts[0].id, date: s.date, start: s.start, end: s.end };
  };
  /** A finished opdracht: created and placed two weeks before, then hours handled after the end. */
  const past = async (s: NewShift, zzp: Actor, hours: "none" | "submitted" | "approved" | "returned" | "invoiced" | "paid", worked?: { start: string; end: string; breakMin: number }) => {
    const sh = await at(addDays(s.date, -14), "09:00", async () => {
      const created = await create(s);
      await signUp(zzp, created.id);
      await confirmPlacement(admin, created.id, zp(zzp));
      return created;
    });
    if (hours === "none") return sh;
    const end = addDays(s.date, 1);
    await at(end, "10:00", () => submitHours(zzp, sh.id, worked ?? { start: s.start, end: s.end, breakMin: s.breakMin ?? 30 }));
    if (hours === "submitted") return sh;
    if (hours === "returned") {
      await at(end, "12:00", () => returnHours(s.planner, sh.id, { note: "Eindtijd was 15:00 volgens de afspraak." }));
      return sh;
    }
    await at(end, "12:00", () => approveHours(s.planner, sh.id));
    if (hours === "approved") return sh;
    await at(addDays(end, 1), "09:00", () => markInvoiced(admin, [sh.id]));
    if (hours === "invoiced") return sh;
    await at(addDays(end, 5), "09:00", () => markPaid(admin, [sh.id]));
    return sh;
  };

  const A = { planner: plannerA, inst: instA.id };
  const B = { planner: plannerB, inst: instB.id };

  // Finished, hours in every state (P1..P5), past placed without hours (P6, P7).
  const p1 = await past({ ...A, dept: deptA.zon, date: day(-9), start: "07:00", end: "15:00", fn: "vig" }, sanne, "paid");
  const p2 = await past({ ...A, dept: deptA.maan, date: day(-8), start: "07:00", end: "15:00", fn: "vig" }, lotte, "invoiced");
  const p3 = await past({ ...B, dept: deptB.duin, date: day(-7), start: "15:00", end: "23:00", fn: "helpende", rate: 3950 }, daan, "approved");
  const p4 = await past({ ...B, dept: deptB.haven, date: day(-6), start: "07:00", end: "15:00", fn: "vig", rate: 4400 }, sanne, "returned", { start: "07:00", end: "16:00", breakMin: 30 });
  const p5 = await past({ ...A, dept: deptA.zon, date: day(-5), start: "07:00", end: "15:00", fn: "helpende", rate: 3800 }, lotte, "submitted");
  // Happy flow target: Sanne submits these hours in the UI, planner Proefhaven approves, admin invoices + pays.
  const p6 = await past({ ...B, dept: deptB.duin, date: day(-2), start: "07:00", end: "15:00", fn: "vig", rate: 4500 }, sanne, "none");
  const p7 = await past({ ...A, dept: deptA.maan, date: day(-3), start: "07:00", end: "15:00", fn: "begeleider", rate: 4000 }, daan, "none");

  // Upcoming.
  const o1 = await create({ ...A, dept: deptA.zon, date: day(1), start: "07:00", end: "15:00", fn: "vig", rate: 4250 });
  const o2 = await create({ ...A, dept: deptA.maan, date: day(2), start: "15:00", end: "23:00", fn: "verpleegkundige", rate: 4800, urgent: true, notes: "Sleutelpas ligt bij de receptie." });
  const o3 = await create({ ...B, dept: deptB.duin, date: day(3), start: "23:00", end: "07:00", fn: "vig", rate: 4400 });
  const o4 = await create({ ...B, dept: deptB.haven, date: day(5), start: "07:00", end: "13:00", breakMin: 15, fn: "helpende", rate: 3900 });
  const o5 = await create({ ...B, dept: deptB.haven, date: day(8), start: "08:00", end: "16:00", fn: "begeleider", rate: 4100 });
  const o6 = await create({ ...A, dept: deptA.maan, date: day(1), start: "07:00", end: "15:00", fn: "verpleegkundige", rate: 5000 });
  const o7 = await create({ ...B, dept: deptB.duin, date: day(1), start: "08:00", end: "16:00", fn: "vig", rate: 4300 });
  const o8 = await create({ ...A, dept: deptA.maan, date: day(9), start: "07:00", end: "15:00", fn: "vig", rate: 4250 });
  const o9 = await create({ ...B, dept: deptB.duin, date: day(10), start: "07:30", end: "13:30", breakMin: 0, fn: "helpende", rate: 3600 });
  const o10 = await create({ ...A, dept: deptA.zon, date: day(11), start: "15:00", end: "23:00", fn: "verpleegkundige", rate: 5200 });
  const o11 = await create({ ...A, dept: deptA.maan, date: day(12), start: "09:00", end: "13:00", breakMin: 0, fn: "begeleider", rate: 4000 });
  const o12 = await create({ ...B, dept: deptB.haven, date: day(13), start: "07:00", end: "15:00", fn: "vig", rate: 4600 });
  const c1 = await create({ ...A, dept: deptA.maan, date: day(4), start: "07:00", end: "15:00", fn: "helpende", rate: 3800 });
  const d1 = await create({ ...A, dept: deptA.zon, date: day(4), start: "15:00", end: "23:00", fn: "vig", rate: 4250, urgent: true });

  // O7: Sanne signs up first, then gets placed on the overlapping O6 → admin sees "Dubbele boeking".
  await signUp(sanne, o7.id);
  await signUp(sanne, o6.id);
  await confirmPlacement(admin, o6.id, zp(sanne));
  // O3 (overnight): two pending sign-ups (aangemeld).
  await signUp(sanne, o3.id);
  await signUp(lotte, o3.id);
  // O10: Mehmet (no BIG check) signed up for verpleegkundige → BIG gate blocks the placement.
  await signUp(mehmet, o10.id);
  // O4 offered to Lotte, O12 offered to Sanne (both open offers on their /zzp).
  await offerShift(admin, o4.id, { zzpProfileId: zp(lotte) });
  await offerShift(admin, o12.id, { zzpProfileId: zp(sanne) });
  // O8 placed for Lotte next week.
  await signUp(lotte, o8.id);
  await confirmPlacement(admin, o8.id, zp(lotte));
  // D1: Lotte signed up, Next2Care declined (niet geplaatst).
  await signUp(lotte, d1.id);
  await declineSignup(admin, d1.id, zp(lotte), { reasonCode: "fit" });
  // C1: cancelled by the planner.
  await signUp(daan, c1.id);
  await cancelShift(plannerA, c1.id, { reasonCode: "expired" });

  // A few notifications read, the rest unread (bell badge + unread highlight).
  for (const who of [sanne, plannerA, admin]) {
    const { items } = await listNotifications(who, { limit: 50 });
    const older = items.slice(Math.ceil(items.length / 2)).map((n) => n.id);
    if (older.length) await markRead(who, older);
  }

  /* ---------------- links for the tests ---------------- */
  const invites: Record<string, string> = {};
  const inviteSpecs: { key: string; email: string; name: string; role: "admin" | "planner" | "zzp"; institutionId?: string; functions?: CareFunction[] }[] = [
    { key: "zzp", email: "e2e-invite-zzp@demo.invalid", name: "Noa Nieuw", role: "zzp", functions: ["vig"] },
    { key: "planner", email: "e2e-invite-planner@demo.invalid", name: "Ruben Nieuw", role: "planner", institutionId: instA.id },
    { key: "admin", email: "e2e-invite-admin@demo.invalid", name: "Anouk Nieuw", role: "admin" },
    // Only viewed (screenshots, axe), never consumed.
    { key: "view", email: "e2e-invite-view@demo.invalid", name: "Vera Kijk", role: "zzp", functions: ["helpende"] },
  ];
  for (const spec of inviteSpecs) {
    const { inviteUrl } = await inviteUser(admin, { email: spec.email, name: spec.name, role: spec.role, institutionId: spec.institutionId ?? null, functions: spec.functions ?? [] });
    invites[spec.key] = new URL(inviteUrl).pathname;
  }
  const reset = await issueToken(String(accepted.get("e2e-daan@demo.invalid")!.id), "reset");

  const seed = {
    generatedAt: new Date().toISOString(),
    today: T,
    timeZone: "Europe/Amsterdam",
    password: process.env.E2E_PASSWORD ? null : DEFAULT_E2E_PASSWORD, // null = read E2E_PASSWORD from the env
    accounts: {
      admin: { email: "e2e-beheer@demo.invalid", name: "Ellen Beheer", role: "admin", id: admin.id },
      plannerA: { email: "e2e-planner-demohof@demo.invalid", name: "Petra Visser", role: "planner", id: plannerA.id },
      plannerB: { email: "e2e-planner-proefhaven@demo.invalid", name: "Joost Mulder", role: "planner", id: plannerB.id },
      sanne: { email: "e2e-sanne@demo.invalid", name: "Sanne de Vries", role: "zzp", id: sanne.id, profileId: zp(sanne) },
      mehmet: { email: "e2e-mehmet@demo.invalid", name: "Mehmet Yilmaz", role: "zzp", id: mehmet.id, profileId: zp(mehmet) },
      lotte: { email: "e2e-lotte@demo.invalid", name: "Lotte Jansen", role: "zzp", id: lotte.id, profileId: zp(lotte) },
      daan: { email: "e2e-daan@demo.invalid", name: "Daan Bakker", role: "zzp", id: daan.id, profileId: zp(daan) },
      lockout: { email: "e2e-lockout@demo.invalid", name: "Iris Slot", role: "zzp" },
      wrongpw: { email: "e2e-wrongpw@demo.invalid", name: "Tom Fout", role: "zzp" },
      terms: { email: "e2e-terms@demo.invalid", name: "Fleur Akkoord", role: "planner" },
    },
    institutions: {
      demohof: { id: instA.id, name: "Zorgcentrum Demohof", departments: { zon: { id: deptA.zon, name: "Afdeling Zon" }, maan: { id: deptA.maan, name: "Afdeling Maan" } } },
      proefhaven: { id: instB.id, name: "Woonzorg Proefhaven", departments: { duin: { id: deptB.duin, name: "Afdeling Duin" }, haven: { id: deptB.haven, name: "Afdeling Haven" } } },
    },
    shifts: { p1, p2, p3, p4, p5, p6, p7, o1, o2, o3, o4, o5, o6, o7, o8, o9, o10, o11, o12, c1, d1 },
    invites,
    resetPath: new URL(reset.url).pathname,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(seed, null, 2));
  console.log(`e2e seed ready for ${T} (database ${dbName}): ${Object.keys(seed.shifts).length} opdrachten, ${Object.keys(seed.accounts).length} test accounts. Wrote ${OUT}`);
}

main()
  .catch((err) => {
    console.error("e2e:seed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => {
    setClock(null);
    return mongoose.disconnect();
  });
