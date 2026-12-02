import { describe, expect, it } from "vitest";
import { isMutable } from "@/lib/constants";
import { assertInstitutionAccess, assertRole, assertZzpAccess, type Actor } from "@/server/actor";
import { diff } from "@/server/audit";
import { randomToken, safeEqual, sha256 } from "@/server/crypto";
import { AppError, fromZod, toActionError } from "@/server/errors";
import { bcryptCost, hashPassword, passwordProblem, verifyPassword } from "@/server/password";
import { cancelInput, inviteInput, parse, shiftInput } from "@/server/validation";

const actor = (over: Partial<Actor>): Actor => ({
  id: "a".repeat(24),
  role: "admin",
  name: "Test",
  email: "t@example.nl",
  institutionId: null,
  zzpProfileId: null,
  lang: "nl",
  termsAcceptedVersion: null,
  ...over,
});

describe("password policy (B-SEC-1)", () => {
  it("requires 10+ characters", () => {
    expect(passwordProblem("kort")).toBe("password.error.short");
    expect(passwordProblem("negen1234")).toBe("password.error.short");
    expect(passwordProblem("lange zin van woorden")).toBeNull();
  });
  it("refuses common passwords and variations", () => {
    expect(passwordProblem("wachtwoord")).toBe("password.error.common");
    expect(passwordProblem("Wachtwoord123!")).toBe("password.error.common");
    expect(passwordProblem("welkomwelkom")).toBe("password.error.common");
    expect(passwordProblem("1234567890")).toBe("password.error.common");
    expect(passwordProblem("aaaaaaaaaaaa")).toBe("password.error.common");
    expect(passwordProblem("Next2Care2026")).toBe("password.error.common");
  });
  it("refuses the e-mail address and too long passwords", () => {
    expect(passwordProblem("jan.jansen@example.nl", "jan.jansen@example.nl")).toBe("password.error.common");
    expect(passwordProblem("jan.jansen", "jan.jansen@example.nl")).toBe("password.error.common");
    expect(passwordProblem("x".repeat(201))).toBe("errors.password.tooLong");
    expect(passwordProblem("y€".repeat(80))).toBeNull(); // long passphrases are fine (no 72-byte limit)
  });
  it("uses cost 12 outside tests", () => {
    const env = process.env.NODE_ENV;
    try {
      (process.env as Record<string, string>).NODE_ENV = "production";
      expect(bcryptCost()).toBe(12);
    } finally {
      (process.env as Record<string, string>).NODE_ENV = env!;
    }
  });
  it("hashes and verifies, including beyond 72 bytes", async () => {
    const long = "een hele lange zin ".repeat(8);
    const hash = await hashPassword(long);
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await verifyPassword(long, hash)).toBe(true);
    expect(await verifyPassword(long.slice(0, 80), hash)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
  });
});

describe("tokens", () => {
  it("are random, URL-safe and hashed with SHA-256", () => {
    const a = randomToken();
    const b = randomToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
  });
});

describe("access helpers (B-SEC-2)", () => {
  it("checks roles", () => {
    expect(() => assertRole(actor({ role: "zzp" }), "admin")).toThrow(AppError);
    expect(() => assertRole(actor({ role: "admin" }), "admin")).not.toThrow();
  });
  it("planner only for own institution", () => {
    const inst = "b".repeat(24);
    expect(() => assertInstitutionAccess(actor({ role: "planner", institutionId: inst }), inst)).not.toThrow();
    expect(() => assertInstitutionAccess(actor({ role: "planner", institutionId: inst }), "c".repeat(24))).toThrow(AppError);
    expect(() => assertInstitutionAccess(actor({ role: "zzp" }), inst)).toThrow(AppError);
    expect(() => assertInstitutionAccess(actor({ role: "admin" }), inst)).not.toThrow();
  });
  it("zzp only for own profile", () => {
    const z = "d".repeat(24);
    expect(() => assertZzpAccess(actor({ role: "zzp", zzpProfileId: z }), z)).not.toThrow();
    expect(() => assertZzpAccess(actor({ role: "zzp", zzpProfileId: z }), "e".repeat(24))).toThrow(AppError);
    expect(() => assertZzpAccess(actor({ role: "planner" }), z)).toThrow(AppError);
  });
  it("notification mutability", () => {
    expect(isMutable("deletionRequest", "admin")).toBe(false);
    expect(isMutable("cancelled", "zzp")).toBe(false);
    expect(isMutable("offer", "zzp")).toBe(false);
    expect(isMutable("newOpdracht", "zzp")).toBe(true);
    expect(isMutable("cancelled", "planner")).toBe(true);
  });
});

describe("audit diff (B-SEC-7)", () => {
  it("keeps only changed keys and never secrets", () => {
    const d = diff({ name: "A", email: "x", passwordHash: "h1" }, { name: "B", email: "x", passwordHash: "h2" });
    expect(d).toEqual({ before: { name: "A" }, after: { name: "B" } });
    expect(diff({ a: 1 }, { a: 1 })).toEqual({ before: null, after: null });
    expect(diff(null, { tokenHash: "t", x: new Date("2026-01-01T00:00:00Z") })).toEqual({ before: null, after: { x: "2026-01-01T00:00:00.000Z" } });
  });
});

describe("validation", () => {
  it("returns i18n keys per field", () => {
    try {
      parse(shiftInput, { institutionId: "x", departmentId: "a".repeat(24), date: "2026-02-30", start: "7:00", end: "15:00", function: "chef" });
      throw new Error("should fail");
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      const f = (e as AppError).fields!;
      expect(f.institutionId).toBe("errors.field.invalid");
      expect(f.date).toBe("errors.field.date");
      expect(f.start).toBe("errors.field.time");
      expect(f.function).toBe("errors.field.invalid");
    }
  });
  it("limits notes to 200 characters (D7)", () => {
    const base = { institutionId: "a".repeat(24), departmentId: "a".repeat(24), date: "2026-12-10", start: "07:00", end: "15:00", function: "vig" };
    expect(() => parse(shiftInput, { ...base, notes: "x".repeat(200) })).not.toThrow();
    expect(() => parse(shiftInput, { ...base, notes: "x".repeat(201) })).toThrow(AppError);
  });
  it("only fixed cancel reasons (B-SEC-10)", () => {
    expect(parse(cancelInput, { reasonCode: "double" }).reasonCode).toBe("double");
    expect(() => parse(cancelInput, { reasonCode: "ziek" })).toThrow(AppError);
  });
  it("invite needs institution for planner and functions for zzp", () => {
    expect(() => parse(inviteInput, { email: "p@x.nl", name: "P", role: "planner" })).toThrow(AppError);
    expect(() => parse(inviteInput, { email: "z@x.nl", name: "Z", role: "zzp", functions: [] })).toThrow(AppError);
    expect(parse(inviteInput, { email: " Z@X.NL ", name: "Z", role: "zzp", functions: ["vig"] }).email).toBe("z@x.nl");
  });
  it("serialises errors for actions without leaking internals", () => {
    const err = toActionError(new Error("db exploded at 10.0.0.1"));
    expect(err).toEqual({ ok: false, code: "internal", messageKey: "errors.internal" });
    const z = fromZod(cancelInput.safeParse({}).error!);
    expect(z.fields?.reasonCode).toBe("cancel.reason.error");
  });
});
