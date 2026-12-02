/**
 * Integration test helpers: a real MongoDB (MONGODB_URI). Each test file uses its own database
 * and drops it afterwards. When MONGODB_URI is not set the suites are skipped with a message.
 */
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach } from "vitest";
import type { CareFunction } from "@/lib/constants";
import { connectDb } from "@/lib/db";
import { ALL_MODELS, Institution, User, ZzpProfile, type IChecks } from "@/models";
import { actorFromUser, type Actor } from "@/server/actor";
import { setClock } from "@/server/clock";
import { hashPassword } from "@/server/password";
import { addDays, todayInAmsterdam } from "@/server/rules";

export const HAS_DB = Boolean(process.env.MONGODB_URI);
if (!HAS_DB) {
  console.warn("\n[integration] MONGODB_URI is not set: integration tests are SKIPPED. They run in CI with a mongo:7 service.\n");
}

export const PASSWORD = "een veilige testzin 42";

/** Use in each file: `useTestDb("shifts")`. */
export function useTestDb(name: string): void {
  beforeAll(async () => {
    process.env.MONGODB_DB = `n2c_test_${name}_${process.pid}`;
    await connectDb();
    await mongoose.connection.dropDatabase();
    await Promise.all(ALL_MODELS.map((m) => m.syncIndexes()));
  });
  beforeEach(async () => {
    setClock(null);
    await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
  });
  afterAll(async () => {
    setClock(null);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    // reset the cached connection in src/lib/db.ts (mutate: the module keeps a reference to this object)
    const g = globalThis as unknown as { _mongoose?: { conn: unknown; promise: unknown } };
    if (g._mongoose) {
      g._mongoose.conn = null;
      g._mongoose.promise = null;
    }
  });
}

export const today = () => todayInAmsterdam(new Date());
export const inDays = (n: number) => addDays(today(), n);

let seq = 0;
const uniq = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

async function makeUser(role: "admin" | "planner" | "zzp", extra: Record<string, unknown> = {}) {
  const u = await User.create({
    email: `${role}-${uniq()}@test.invalid`,
    name: `${role} ${uniq()}`,
    role,
    passwordHash: await hashPassword(PASSWORD),
    termsAcceptedVersion: "2026-12-concept",
    ...extra,
  });
  return u.toObject();
}

export async function createAdmin(): Promise<Actor> {
  return actorFromUser(await makeUser("admin"));
}

export async function createInstitution(name = "Zorgcentrum Test") {
  const inst = await Institution.create({
    name: `${name} ${uniq()}`,
    city: "Almere",
    departments: [
      { name: "Zon", address: "Teststraat 1", arrivalInfo: "Hoofdingang", contactName: "Contact", contactPhone: "0612345678" },
      { name: "Maan", address: "Teststraat 2", arrivalInfo: "Ingang B" },
    ],
  });
  return { id: String(inst._id), deptId: String(inst.departments[0]._id), dept2Id: String(inst.departments[1]._id), doc: inst };
}

export async function createPlanner(institutionId: string): Promise<Actor> {
  return actorFromUser(await makeUser("planner", { institution: institutionId }));
}

export async function createZzp(functions: CareFunction[] = ["vig"], checks: IChecks = {}, extra: Record<string, unknown> = {}): Promise<Actor & { profileId: string }> {
  const u = await makeUser("zzp");
  const p = await ZzpProfile.create({ user: u._id, name: u.name, functions, checks, kvkNumber: "12345678", ...extra });
  await User.updateOne({ _id: u._id }, { $set: { zzpProfile: p._id } });
  const actor = actorFromUser({ ...u, zzpProfile: p._id });
  return { ...actor, profileId: String(p._id) };
}

export const validBig = (): IChecks => ({ bigResult: "registered", bigCheckedAt: new Date(), bigNumber: "12345678901" });

/** Freeze the service clock at an absolute time (Date) or relative to an opdracht start. */
export function setNow(d: Date): void {
  setClock(d);
}

export async function expectAppError(p: Promise<unknown>, code: string, messageKey?: string): Promise<void> {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; messageKey?: string };
    if (err.code !== code) throw new Error(`Expected AppError ${code}${messageKey ? `/${messageKey}` : ""}, got ${err.code}/${err.messageKey}: ${String(e)}`);
    if (messageKey && err.messageKey !== messageKey) throw new Error(`Expected messageKey ${messageKey}, got ${err.messageKey}`);
    return;
  }
  throw new Error(`Expected AppError ${code}${messageKey ? `/${messageKey}` : ""}, but it resolved`);
}
