import { describe, expect, it } from "vitest";
import { format } from "@/i18n/format";
import { coreEn } from "@/i18n/core.en";
import { coreNl } from "@/i18n/core.nl";
import { en, nl, translate } from "@/i18n/messages";

describe("i18n", () => {
  it("has every Dutch key in English and no empty Dutch text", () => {
    for (const k of Object.keys(nl)) {
      expect(typeof (en as Record<string, string>)[k], k).toBe("string");
    }
    const emptyNl = Object.entries(nl).filter(([k, v]) => !v && k !== "legal.dutchOnly");
    expect(emptyNl).toEqual([]);
  });
  it("interpolates and pluralises", () => {
    expect(format("Hallo {name}", { name: "Jay" })).toBe("Hallo Jay");
    expect(format("{count, plural, one {# regel} other {# regels}}", { count: 1 })).toBe("1 regel");
    expect(format("{count, plural, one {# regel} other {# regels}}", { count: 3 })).toBe("3 regels");
    expect(format("{count, plural, =0 {geen} other {#}}", { count: 0 })).toBe("geen");
    expect(format("Missing {x}")).toBe("Missing {x}");
    expect(translate("en", "toast.markedPaid", { count: 2 })).toBe("2 lines marked as paid");
    expect(translate("nl", "header.bell.unread", { count: 1 })).toBe("1 nieuwe melding");
  });
  it("covers every service error key", () => {
    const keys = [
      "login.error.invalid",
      "login.error.locked",
      "errors.big.expired",
      "errors.shift.overlap",
      "form.opdracht.error.past",
      "form.hours.error.future",
      "cancel.blocked.hours",
      "zzp.offer.expired",
      "zzp.avail.locked",
      "form.opdracht.rateNote",
      "form.opdracht.rateWarning",
      "admin.accounts.invite.emailTaken",
    ];
    for (const k of keys) expect(Object.prototype.hasOwnProperty.call(nl, k), k).toBe(true);
  });
  it("avoids words from the DBA don't-list in app-only texts", () => {
    const banned = /\b(rooster|inroosteren|toewijzen|medewerker|personeel|salaris|loon|werkgever|inklokken|roster|employee|salary|wage|employer|clock in)\b/i;
    for (const [k, v] of [...Object.entries(coreNl), ...Object.entries(coreEn)]) expect(banned.test(v), `${k}: ${v}`).toBe(false);
  });
});
