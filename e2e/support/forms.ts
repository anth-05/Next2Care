/** Filling the opdracht form (ui-spec 3.6) and the hours form, plus per-role pages in one test. */
import type { Browser, Locator, Page } from "@playwright/test";
import { choose, pickChoice } from "./app";
import { t } from "./copy";
import { authFile, type AccountKey } from "./env";

export interface OpdrachtFields {
  department?: string;
  functionLabel?: string;
  date?: string;
  start?: string;
  end?: string;
  breakMin?: number;
  rate?: string;
}

/** Fill only the given fields of the opdracht form. */
export async function fillOpdracht(page: Page, f: OpdrachtFields): Promise<void> {
  if (f.department) await choose(page.getByLabel(t("form.opdracht.department"), { exact: true }), f.department, new RegExp(f.department));
  if (f.functionLabel) await pickChoice(page, t("form.opdracht.function"), f.functionLabel);
  if (f.date) await page.getByLabel(t("form.opdracht.date"), { exact: true }).fill(f.date);
  if (f.start) await page.getByLabel(t("form.opdracht.start"), { exact: true }).fill(f.start);
  if (f.end) await page.getByLabel(t("form.opdracht.end"), { exact: true }).fill(f.end);
  if (f.breakMin !== undefined) {
    const label = f.breakMin === 0 ? new RegExp(`^(${t("form.opdracht.break.none")}|0 min)`, "i") : new RegExp(`^${f.breakMin}\\s*min`);
    await choose(page.getByLabel(t("form.opdracht.break"), { exact: true }), String(f.breakMin), label);
  }
  if (f.rate) await page.getByLabel(new RegExp(`^${t("form.opdracht.rate")}`)).fill(f.rate);
}

/** Submit; a form that already disables the button on invalid input counts as submitted-and-refused. */
export async function submitOpdracht(page: Page): Promise<void> {
  const button = page.getByRole("button", { name: t("form.opdracht.submitNew") });
  if (await button.isEnabled()) await button.click();
}

/** Hours form inside a dialog/sheet (or inline): set times and submit. */
export async function fillHours(scope: Page | Locator, h: { start?: string; end?: string }): Promise<void> {
  if (h.start) await scope.getByLabel(t("form.hours.start"), { exact: true }).fill(h.start);
  if (h.end) await scope.getByLabel(t("form.hours.end"), { exact: true }).fill(h.end);
}

/** A fresh page logged in as the account (stored session from auth.setup.ts). */
export async function pageAs(browser: Browser, key: AccountKey): Promise<Page> {
  const context = await browser.newContext({ storageState: authFile(key), viewport: { width: 1440, height: 900 }, locale: "nl-NL", timezoneId: "Europe/Amsterdam" });
  return context.newPage();
}
