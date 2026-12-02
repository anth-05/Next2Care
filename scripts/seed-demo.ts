/**
 * Clearly fake demo data for a test database. Refuses to run unless ALLOW_DEMO_SEED=true.
 * Never run against production. All accounts use @demo.invalid addresses.
 *   ALLOW_DEMO_SEED=true npm run seed:demo
 * Prints invite links for the demo accounts (no passwords are created here).
 */
import "./_env";
import mongoose from "mongoose";
import { connectDb } from "@/lib/db";
import { Institution, User, ZzpProfile, Shift } from "@/models";
import { issueToken } from "@/server/auth";
import { getConfig } from "@/server/config";
import { addDays, shiftInstants, todayInAmsterdam } from "@/server/rules";

async function main() {
  if (!getConfig().allowDemoSeed) {
    console.error("Refusing to seed: set ALLOW_DEMO_SEED=true (test databases only).");
    process.exit(2);
  }
  await connectDb();
  if (await User.exists({ email: /@demo\.invalid$/ })) {
    console.error("Demo data already present (accounts ending in @demo.invalid). Nothing done.");
    return;
  }
  const inst = await Institution.create({
    name: "Demo Zorgcentrum De Proef",
    city: "Almere",
    departments: [
      { name: "Afdeling Zon (demo)", address: "Demostraat 1, 1300 AA Almere", arrivalInfo: "Hoofdingang, meld je bij de balie.", contactName: "Demo Contact", contactPhone: "+31 6 00000000" },
      { name: "Afdeling Maan (demo)", address: "Demostraat 1, 1300 AA Almere", arrivalInfo: "Ingang B, 1e verdieping.", contactName: "Demo Contact", contactPhone: "+31 6 00000000" },
    ],
  });
  const admin = await User.create({ email: "beheer@demo.invalid", name: "Demo Beheer", role: "admin" });
  const planner = await User.create({ email: "planner@demo.invalid", name: "Demo Planner", role: "planner", institution: inst._id });
  const zUser = await User.create({ email: "zzp@demo.invalid", name: "Demo Zzp'er", role: "zzp" });
  const profile = await ZzpProfile.create({ user: zUser._id, name: "Demo Zzp'er", functions: ["vig", "helpende"], ownRateCents: 4250, kvkNumber: "00000000" });
  await User.updateOne({ _id: zUser._id }, { $set: { zzpProfile: profile._id } });

  const today = todayInAmsterdam(new Date());
  const shifts = [
    { d: 1, start: "07:00", end: "15:00", fn: "vig" as const, dept: 0 },
    { d: 2, start: "15:00", end: "23:00", fn: "helpende" as const, dept: 1 },
    { d: 3, start: "23:00", end: "07:00", fn: "vig" as const, dept: 0 },
  ];
  for (const s of shifts) {
    const date = addDays(today, s.d);
    await Shift.create({
      institution: inst._id,
      department: inst.departments[s.dept]._id,
      departmentName: inst.departments[s.dept].name,
      date,
      start: s.start,
      end: s.end,
      breakMin: 30,
      ...shiftInstants(date, s.start, s.end),
      function: s.fn,
      rateCents: 4250,
      createdBy: planner._id,
    });
  }
  for (const u of [admin, planner, zUser]) {
    const { url } = await issueToken(String(u._id), "invite");
    console.log(`${u.email}: ${url}`);
  }
}

main()
  .catch((err) => {
    console.error("seed:demo failed:", (err as Error).message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
