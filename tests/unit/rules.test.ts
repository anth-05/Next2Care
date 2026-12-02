import { describe, expect, it } from "vitest";
import {
  absoluteSpan,
  addDays,
  addMonths,
  amountCents,
  amsterdamToUtc,
  bigGate,
  buildCsv,
  canCancel,
  csvCell,
  csvRow,
  deriveStatus,
  durationMinutes,
  findConflict,
  formatCentsNl,
  formatHoursNl,
  hasStarted,
  hoursCsvRow,
  isOvernight,
  isPastDate,
  isUnavailable,
  isValidDate,
  isValidMonth,
  mondayOf,
  monthRange,
  overlaps,
  parseEuroToCents,
  parseTime,
  rateWarning,
  shiftInstants,
  span,
  timeProblem,
  todayInAmsterdam,
  weekDates,
  workedMinutes,
} from "@/server/rules";

describe("parsing", () => {
  it("parses HH:MM", () => {
    expect(parseTime("00:00")).toBe(0);
    expect(parseTime("07:30")).toBe(450);
    expect(parseTime("23:59")).toBe(1439);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("7:30")).toBeNull();
    expect(parseTime("12:60")).toBeNull();
    expect(parseTime("")).toBeNull();
    expect(parseTime(undefined)).toBeNull();
  });
  it("validates dates and months", () => {
    expect(isValidDate("2026-12-02")).toBe(true);
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2027-02-29")).toBe(false);
    expect(isValidDate("2026-13-01")).toBe(false);
    expect(isValidDate("2026-1-01")).toBe(false);
    expect(isValidMonth("2026-12")).toBe(true);
    expect(isValidMonth("2026-00")).toBe(false);
  });
  it("does calendar arithmetic", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-12-02", -12)).toBe("2025-12-02");
    expect(addMonths("2026-12-02", -24)).toBe("2024-12-02");
    expect(mondayOf("2026-12-02")).toBe("2026-11-30"); // Wednesday
    expect(mondayOf("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(weekDates("2026-12-02")).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(monthRange("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
});

describe("durations", () => {
  it("handles normal and overnight opdrachten", () => {
    expect(span("07:00", "15:00")).toEqual([420, 900]);
    expect(span("23:00", "07:00")).toEqual([1380, 1860]);
    expect(durationMinutes("23:00", "07:00")).toBe(480);
    expect(isOvernight("23:00", "07:00")).toBe(true);
    expect(isOvernight("07:00", "15:00")).toBe(false);
    expect(workedMinutes("07:00", "15:30", 30)).toBe(480);
    expect(workedMinutes("22:00", "06:00", 45)).toBe(435);
  });
});

describe("timeProblem (prototype rules)", () => {
  it("accepts a normal opdracht", () => {
    expect(timeProblem("07:00", "15:00", 30)).toBeNull();
    expect(timeProblem("23:00", "07:00", 0)).toBeNull();
    expect(timeProblem("19:00", "07:00", 30)).toBeNull(); // exactly 12 h
  });
  it("refuses missing or invalid times", () => {
    expect(timeProblem("", "15:00", 0)?.key).toBe("errors.time.missing");
    expect(timeProblem("7", "15:00", 0)?.key).toBe("errors.time.invalid");
  });
  it("refuses start = end", () => {
    expect(timeProblem("08:00", "08:00", 0)?.key).toBe("form.opdracht.error.same");
  });
  it("refuses more than 12 hours, incl. overnight typos", () => {
    const p = timeProblem("07:00", "19:30", 0);
    expect(p?.key).toBe("form.opdracht.error.tooLong");
    // end before start by mistake → 23 h overnight
    const q = timeProblem("15:00", "14:00", 0);
    expect(q?.key).toBe("form.opdracht.error.tooLong");
    expect(q && "params" in q ? q.params.overnight : 0).toBe(1);
  });
  it("refuses break >= duration and invalid breaks", () => {
    expect(timeProblem("07:00", "08:00", 60)?.key).toBe("form.opdracht.error.break");
    expect(timeProblem("07:00", "08:00", 90)?.key).toBe("form.opdracht.error.break");
    expect(timeProblem("07:00", "08:00", -5)?.key).toBe("errors.time.breakInvalid");
    expect(timeProblem("07:00", "08:00", 1.5)?.key).toBe("errors.time.breakInvalid");
    expect(timeProblem("07:00", "08:00", 59)).toBeNull();
  });
});

describe("Europe/Amsterdam", () => {
  it("computes today in Amsterdam, not UTC", () => {
    expect(todayInAmsterdam(new Date("2026-12-02T23:30:00Z"))).toBe("2026-12-03"); // 00:30 CET
    expect(todayInAmsterdam(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01"); // 00:30 CEST
    expect(todayInAmsterdam(new Date("2026-12-02T22:59:00Z"))).toBe("2026-12-02");
  });
  it("converts wall clock to UTC across DST", () => {
    expect(amsterdamToUtc("2026-12-02", "07:00").toISOString()).toBe("2026-12-02T06:00:00.000Z");
    expect(amsterdamToUtc("2026-07-01", "07:00").toISOString()).toBe("2026-07-01T05:00:00.000Z");
    // DST starts 2026-03-29 at 02:00 → 03:00
    expect(amsterdamToUtc("2026-03-29", "01:00").toISOString()).toBe("2026-03-29T00:00:00.000Z");
    expect(amsterdamToUtc("2026-03-29", "04:00").toISOString()).toBe("2026-03-29T02:00:00.000Z");
  });
  it("derives shift instants for overnight opdrachten", () => {
    const { startsAt, endsAt } = shiftInstants("2026-12-02", "23:00", "07:00");
    expect(startsAt.toISOString()).toBe("2026-12-02T22:00:00.000Z");
    expect(endsAt.toISOString()).toBe("2026-12-03T06:00:00.000Z");
    // night across the autumn DST change (2026-10-25 03:00 → 02:00) is 9 real hours
    const dst = shiftInstants("2026-10-24", "23:00", "07:00");
    expect((dst.endsAt.getTime() - dst.startsAt.getTime()) / 3_600_000).toBe(9);
  });
  it("past date: before today only", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    expect(isPastDate("2026-12-01", now)).toBe(true);
    expect(isPastDate("2026-12-02", now)).toBe(false);
    expect(isPastDate("2026-12-03", now)).toBe(false);
    // 23:30 UTC on 2 Dec is already 3 Dec in Amsterdam
    expect(isPastDate("2026-12-02", new Date("2026-12-02T23:30:00Z"))).toBe(true);
  });
  it("has started", () => {
    const now = new Date("2026-12-02T06:30:00Z"); // 07:30 Amsterdam
    expect(hasStarted("2026-12-02", "07:00", now)).toBe(true);
    expect(hasStarted("2026-12-02", "08:00", now)).toBe(false);
  });
});

describe("overlap (incl. across midnight)", () => {
  const day = { date: "2026-12-02", start: "07:00", end: "15:00" };
  it("detects simple overlap", () => {
    expect(overlaps(day, { date: "2026-12-02", start: "14:00", end: "22:00" })).toBe(true);
    expect(overlaps(day, { date: "2026-12-02", start: "15:00", end: "23:00" })).toBe(false); // touching
    expect(overlaps(day, { date: "2026-12-03", start: "07:00", end: "15:00" })).toBe(false);
  });
  it("detects overlap across midnight", () => {
    const night = { date: "2026-12-02", start: "23:00", end: "07:00" };
    expect(overlaps(night, { date: "2026-12-03", start: "06:00", end: "14:00" })).toBe(true);
    expect(overlaps(night, { date: "2026-12-03", start: "07:00", end: "15:00" })).toBe(false);
    expect(overlaps({ date: "2026-12-01", start: "22:00", end: "06:00" }, night)).toBe(false);
    expect(overlaps({ date: "2026-12-01", start: "22:00", end: "23:30" }, { date: "2026-12-01", start: "23:00", end: "07:00" })).toBe(true);
  });
  it("finds the first conflict", () => {
    const others = [
      { id: "a", date: "2026-12-01", start: "07:00", end: "15:00" },
      { id: "b", date: "2026-12-02", start: "13:00", end: "21:00" },
    ];
    expect(findConflict(day, others)?.id).toBe("b");
    expect(findConflict({ date: "2026-12-05", start: "07:00", end: "15:00" }, others)).toBeUndefined();
    expect(absoluteSpan(day)[1] - absoluteSpan(day)[0]).toBe(480);
  });
  it("respects unavailable days", () => {
    expect(isUnavailable(["2026-12-02"], "2026-12-02")).toBe(true);
    expect(isUnavailable(["2026-12-02"], "2026-12-03")).toBe(false);
    expect(isUnavailable(undefined, "2026-12-03")).toBe(false);
  });
});

describe("BIG gate (B-CHK-4)", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  it("only applies to verpleegkundige", () => {
    expect(bigGate("vig", null, now, 12)).toBeNull();
    expect(bigGate("helpende", { bigResult: "notRegistered" }, now, 12)).toBeNull();
  });
  it("needs a registered result checked within N months", () => {
    expect(bigGate("verpleegkundige", null, now, 12)).toBe("errors.big.missing");
    expect(bigGate("verpleegkundige", { bigResult: "registered" }, now, 12)).toBe("errors.big.missing");
    expect(bigGate("verpleegkundige", { bigResult: "restriction", bigCheckedAt: now }, now, 12)).toBe("errors.big.notRegistered");
    expect(bigGate("verpleegkundige", { bigResult: "registered", bigCheckedAt: new Date("2026-01-15") }, now, 12)).toBeNull();
    expect(bigGate("verpleegkundige", { bigResult: "registered", bigCheckedAt: new Date("2025-12-02T12:00:00Z") }, now, 12)).toBeNull();
    expect(bigGate("verpleegkundige", { bigResult: "registered", bigCheckedAt: new Date("2025-12-01T12:00:00Z") }, now, 12)).toBe("errors.big.expired");
    expect(bigGate("verpleegkundige", { bigResult: "registered", bigCheckedAt: new Date("2025-12-01T12:00:00Z") }, now, 24)).toBeNull();
  });
});

describe("rates", () => {
  it("warns at or below the threshold, never for unknown rates", () => {
    expect(rateWarning(3800, 3800)).toBe(true);
    expect(rateWarning(3700, 3800)).toBe(true);
    expect(rateWarning(3801, 3800)).toBe(false);
    expect(rateWarning(null, 3800)).toBe(false);
    expect(rateWarning(undefined, 3800)).toBe(false);
  });
  it("computes amounts and formats Dutch decimals", () => {
    expect(amountCents(450, 4250)).toBe(31875);
    expect(formatCentsNl(31875)).toBe("318,75");
    expect(formatCentsNl(5)).toBe("0,05");
    expect(formatHoursNl(450)).toBe("7,50");
    expect(formatHoursNl(435)).toBe("7,25");
    expect(parseEuroToCents("42,50")).toBe(4250);
    expect(parseEuroToCents("€ 38")).toBe(3800);
    expect(parseEuroToCents("38.5")).toBe(3850);
    expect(parseEuroToCents("abc")).toBeNull();
  });
});

describe("derived status", () => {
  it("follows the priority of ui-spec 2.2", () => {
    expect(deriveStatus({ status: "open" })).toBe("open");
    expect(deriveStatus({ status: "open", signups: [{ status: "withdrawn" }] })).toBe("open");
    expect(deriveStatus({ status: "open", signups: [{ status: "pending" }] })).toBe("aangemeld");
    expect(deriveStatus({ status: "offered" })).toBe("aangeboden");
    expect(deriveStatus({ status: "placed" })).toBe("geplaatst");
    expect(deriveStatus({ status: "placed", hours: { status: "submitted" } })).toBe("urenIngediend");
    expect(deriveStatus({ status: "placed", hours: { status: "returned" } })).toBe("teruggestuurd");
    expect(deriveStatus({ status: "placed", hours: { status: "approved" } })).toBe("urenAkkoord");
    expect(deriveStatus({ status: "placed", hours: { status: "approved", invoicedAt: new Date() } })).toBe("gefactureerd");
    expect(deriveStatus({ status: "placed", hours: { status: "approved", invoicedAt: new Date(), paidAt: new Date() } })).toBe("betaald");
    expect(deriveStatus({ status: "cancelled", hours: null })).toBe("geannuleerd");
  });
  it("cancel only before hours", () => {
    expect(canCancel({ status: "placed" })).toBe(true);
    expect(canCancel({ status: "placed", hours: { status: "submitted" } })).toBe(false);
    expect(canCancel({ status: "cancelled" })).toBe(false);
  });
});

describe("CSV", () => {
  it("quotes, escapes and guards formulas", () => {
    expect(csvCell('Zorg "De Linde"')).toBe('"Zorg ""De Linde"""');
    expect(csvCell("=SUM(A1)")).toBe(`"'=SUM(A1)"`);
    expect(csvCell(-5)).toBe('"-5"');
    expect(csvCell(null)).toBe('""');
    expect(csvRow(["a", 1, ""])).toBe('"a";"1";""');
  });
  it("builds a file with BOM and CRLF", () => {
    const csv = buildCsv([["Datum"], ["2026-12-02"]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toBe('﻿"Datum"\r\n"2026-12-02"\r\n');
  });
  it("builds an hours row with Dutch decimals", () => {
    const row = hoursCsvRow({
      date: "2026-12-02",
      institution: "Zorgcentrum",
      department: "Zon",
      zzpName: "A. Test",
      kvkNumber: "12345678",
      fn: "Verpleegkundige",
      start: "07:00",
      end: "15:00",
      breakMin: 30,
      rateCents: 4250,
      hoursStatus: "akkoord",
      invoicedAt: "",
      paidAt: "",
    });
    expect(row.slice(8, 12)).toEqual([30, "7,50", "42,50", "318,75"]);
    const noRate = hoursCsvRow({ date: "2026-12-02", institution: "", department: "", zzpName: "", kvkNumber: "", fn: "", start: "23:00", end: "07:00", breakMin: 0, rateCents: null, hoursStatus: "", invoicedAt: "", paidAt: "" });
    expect(noRate.slice(9, 12)).toEqual(["8,00", "", ""]);
  });
});
