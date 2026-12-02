/**
 * Sad flows in the UI (D4): opdracht form time rules show inline errors, double booking is blocked,
 * the BIG gate blocks a placement, the cancel dialog shows the terms and requires a reason.
 */
import { expect, test } from "@playwright/test";
import { openScreen, strip } from "./support/app";
import { t, timeRange } from "./support/copy";
import { account, authFile, seed, shift } from "./support/env";
import { fillOpdracht, submitOpdracht } from "./support/forms";

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

test.describe("opdrachtformulier: tijdregels", () => {
  test.use({ storageState: authFile("plannerA") });

  const base = () => ({ department: seed().institutions.demohof.departments.zon.name, functionLabel: t("function.helpende"), date: addDays(seed().today, 5), rate: "42,00" });
  const cases = [
    { name: "date in the past", fields: () => ({ ...base(), date: addDays(seed().today, -1), start: "07:00", end: "15:00", breakMin: 30 }), error: "form.opdracht.error.past", field: "form.opdracht.date" },
    { name: "end equals start", fields: () => ({ ...base(), start: "07:00", end: "07:00", breakMin: 0 }), error: "form.opdracht.error.same", field: "form.opdracht.end" },
    { name: "longer than 12 hours", fields: () => ({ ...base(), start: "07:00", end: "20:00", breakMin: 30 }), error: "form.opdracht.error.tooLong", field: "form.opdracht.end" },
    { name: "break as long as the opdracht", fields: () => ({ ...base(), start: "07:00", end: "07:30", breakMin: 30 }), error: "form.opdracht.error.break", field: "form.opdracht.break" },
  ];
  for (const c of cases) {
    test(`${c.name} → inline error, nothing created`, async ({ page }) => {
      await openScreen(page, "/planner/opdrachten/nieuw");
      await fillOpdracht(page, c.fields());
      await submitOpdracht(page);
      const message = t(c.error);
      await expect(page.getByText(message).first()).toBeVisible();
      // Inline: the field itself is marked invalid and points at the message (B-A11Y-3).
      const field = page.getByLabel(t(c.field), { exact: true });
      await expect(field).toHaveAttribute("aria-invalid", "true");
      const describedBy = (await field.getAttribute("aria-describedby")) ?? "";
      const described = await Promise.all(describedBy.split(/\s+/).filter(Boolean).map((id) => page.locator(`[id="${id}"]`).innerText()));
      expect(described.join(" ")).toContain(message);
      await expect(page).toHaveURL(/\/planner\/opdrachten\/nieuw/);
    });
  }
});

test.describe("dubbele boeking", () => {
  test.describe("zzp'er", () => {
    test.use({ storageState: authFile("sanne") });
    test("overlapping open opdracht cannot be signed up for", async ({ page }) => {
      const o1 = shift("o1");
      await openScreen(page, "/zzp/open");
      const row = strip(page, timeRange(o1.start, o1.end), seed().institutions.demohof.departments.zon.name);
      await expect(row).toBeVisible();
      await expect(row).toContainText(t("zzp.open.overlap"));
      await expect(row.getByRole("button", { name: t("zzp.open.signupButton") })).toBeDisabled();
    });
  });

  test.describe("beheer", () => {
    test.use({ storageState: authFile("admin") });
    test("placement blocked for a zzp'er already placed at that time", async ({ page }) => {
      const o7 = shift("o7");
      await openScreen(page, "/beheer/aanmeldingen");
      const row = strip(page, timeRange(o7.start, o7.end), account("sanne").name);
      await expect(row).toBeVisible();
      await expect(row).toContainText(t("admin.signups.blocked.overlap"));
      await expect(row.getByRole("button", { name: t("admin.signups.confirm") })).toBeDisabled();
    });

    test("BIG gate: verpleegkundige without a BIG check cannot be placed", async ({ page }) => {
      const o10 = shift("o10");
      await openScreen(page, "/beheer/aanmeldingen");
      const row = strip(page, timeRange(o10.start, o10.end), account("mehmet").name);
      await expect(row).toBeVisible();
      await expect(row).toContainText(t("admin.signups.blocked.big"));
      await expect(row.getByRole("button", { name: t("admin.signups.confirm") })).toBeDisabled();
    });
  });
});

test.describe("annuleren", () => {
  test.use({ storageState: authFile("plannerA") });
  test("cancel dialog shows the terms and requires a reason", async ({ page }) => {
    const o11 = shift("o11");
    await openScreen(page, `/planner/opdrachten/${o11.id}`);
    await page.getByRole("button", { name: /annuleren/i }).first().click();
    const dialog = page.getByRole("dialog", { name: t("cancel.title") });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(t("cancel.termsTitle"))).toBeVisible();
    await expect(dialog.getByText(/versie/i).first()).toBeVisible();
    // Fixed reasons only, no free text (B-SEC-10).
    await expect(dialog.getByRole("radio", { name: t("cancel.reason.expired") })).toBeVisible();
    await expect(dialog.getByRole("textbox")).toHaveCount(0);
    // "Terug" is the safe default.
    await expect(dialog.getByRole("button", { name: t("cancel.keep") })).toBeFocused();
    await dialog.getByRole("button", { name: t("cancel.confirm") }).click();
    await expect(dialog.getByText(t("cancel.reason.error"))).toBeVisible();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("radio", { name: t("cancel.reason.expired") }).check();
    await dialog.getByRole("button", { name: t("cancel.confirm") }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(t("cancel.done")).or(page.getByText(t("status.geannuleerd"))).first()).toBeVisible();
  });
});
