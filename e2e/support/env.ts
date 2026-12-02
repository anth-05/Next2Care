/**
 * Shared settings for the e2e suite: where things live and how the seed is read.
 * The seed file is read lazily, so `playwright test --list` works without a database.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const ROOT = resolve(__dirname, "..", "..");
export const OUTPUT_DIR = resolve(process.env.E2E_OUTPUT_DIR || resolve(ROOT, "e2e/.output"));
export const SEED_FILE = resolve(process.env.E2E_SEED_FILE || resolve(OUTPUT_DIR, "seed.json"));
export const AUTH_DIR = resolve(OUTPUT_DIR, "auth");
export const SCREENSHOT_DIR = resolve(OUTPUT_DIR, "screenshots");
export const PORT = Number(process.env.E2E_PORT || 3100);
export const BASE_URL = process.env.E2E_BASE_URL || `http://localhost:${PORT}`;
/** When true, a missing screen (404 or the "In opbouw" placeholder) fails the test instead of fixme. */
export const STRICT = process.env.E2E_STRICT === "true";

export interface SeedShift {
  id: string;
  date: string;
  start: string;
  end: string;
}
export interface SeedAccount {
  email: string;
  name: string;
  role: "admin" | "planner" | "zzp";
  id?: string;
  profileId?: string;
}
export type AccountKey = "admin" | "plannerA" | "plannerB" | "sanne" | "mehmet" | "lotte" | "daan" | "lockout" | "wrongpw" | "terms";
export type ShiftKey = "p1" | "p2" | "p3" | "p4" | "p5" | "p6" | "p7" | "o1" | "o2" | "o3" | "o4" | "o5" | "o6" | "o7" | "o8" | "o9" | "o10" | "o11" | "o12" | "c1" | "d1";

export interface Seed {
  generatedAt: string;
  today: string;
  password: string | null;
  accounts: Record<AccountKey, SeedAccount>;
  institutions: {
    demohof: { id: string; name: string; departments: { zon: { id: string; name: string }; maan: { id: string; name: string } } };
    proefhaven: { id: string; name: string; departments: { duin: { id: string; name: string }; haven: { id: string; name: string } } };
  };
  shifts: Record<ShiftKey, SeedShift>;
  invites: Record<"zzp" | "planner" | "admin" | "view", string>;
  resetPath: string;
}

let cached: Seed | null = null;

export function seed(): Seed {
  if (cached) return cached;
  if (!existsSync(SEED_FILE)) {
    throw new Error(`E2E seed file not found at ${SEED_FILE}. Run "ALLOW_DEMO_SEED=true MONGODB_DB=n2c_e2e npm run e2e:seed" first (see docs/ARCHITECTURE.md, End-to-end tests).`);
  }
  cached = JSON.parse(readFileSync(SEED_FILE, "utf8")) as Seed;
  return cached;
}

export function password(): string {
  const p = process.env.E2E_PASSWORD || seed().password;
  if (!p) throw new Error("E2E_PASSWORD is not set, and the seed was made with a custom password.");
  return p;
}

export function account(key: AccountKey): SeedAccount {
  return seed().accounts[key];
}

export function shift(key: ShiftKey): SeedShift {
  return seed().shifts[key];
}

/** Storage state file for a logged-in account (written by auth.setup.ts). */
export function authFile(key: AccountKey): string {
  return resolve(AUTH_DIR, `${key}.json`);
}
