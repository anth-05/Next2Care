import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";

/** B-SEC-1: bcrypt cost 12. Tests may lower it via BCRYPT_COST, but only when NODE_ENV=test. */
export function bcryptCost(): number {
  if (process.env.NODE_ENV === "test" && process.env.BCRYPT_COST) return Number(process.env.BCRYPT_COST);
  return 12;
}

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;

/**
 * Small list of very common passwords (international + Dutch). Compared case-insensitively,
 * also after stripping trailing digits/punctuation ("Welkom2026!" → "welkom").
 */
const COMMON = new Set([
  "password", "passw0rd", "wachtwoord", "welkom", "welkomwelkom", "qwerty", "qwertyuiop", "azerty", "letmein",
  "iloveyou", "admin", "administrator", "monkey", "dragon", "sunshine", "princess", "football", "voetbal",
  "baseball", "master", "superman", "trustno1", "abc123", "abcdef", "abcdefgh", "abcdefghij", "geheim",
  "zomer", "winter", "lente", "herfst", "nederland", "amsterdam", "rotterdam", "almere", "ajax", "feyenoord",
  "next2care", "nexttocare", "zorg", "verpleegkundige", "planning", "changeme", "default", "secret",
  "1234567890", "0123456789", "123456789", "12345678", "11111111", "1111111111", "000000", "0000000000",
  "123123123", "987654321", "1q2w3e4r", "1q2w3e4r5t", "zaq12wsx", "asdfghjkl", "asdfasdf", "q1w2e3r4",
  "hallo", "hallohallo", "test", "testtest", "welcome", "hello", "computer", "internet", "starwars",
]);

export type PasswordProblem = "password.error.short" | "errors.password.tooLong" | "password.error.common";

/** Password policy: 10-200 characters, not on the common list, not the e-mail address. */
export function passwordProblem(password: string, email?: string): PasswordProblem | null {
  if (typeof password !== "string" || password.length < PASSWORD_MIN) return "password.error.short";
  if (password.length > PASSWORD_MAX) return "errors.password.tooLong";
  const lower = password.toLowerCase();
  const stripped = lower.replace(/[\d\W_]+$/u, "");
  if (COMMON.has(lower) || COMMON.has(stripped) || /^(.)\1+$/.test(lower) || /^\d+$/.test(lower)) {
    return "password.error.common";
  }
  if (email) {
    const e = email.toLowerCase();
    if (lower === e || lower === e.split("@")[0]) return "password.error.common";
  }
  return null;
}

/**
 * bcrypt only reads the first 72 bytes, so the password is pre-hashed with SHA-256 (base64, 44 chars).
 * This keeps long passphrases fully significant.
 */
function prehash(password: string): string {
  return createHash("sha256").update(password, "utf8").digest("base64");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(prehash(password), bcryptCost());
}

export async function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(prehash(password), hash);
}

/** A valid hash of a random value, compared against when the e-mail is unknown (equal timing). */
let dummyHash: string | null = null;
export async function dummyVerify(password: string): Promise<void> {
  if (!dummyHash) dummyHash = await bcrypt.hash("dummy-not-a-password", bcryptCost());
  await bcrypt.compare(prehash(password), dummyHash);
}
