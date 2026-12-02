/**
 * Happy flows across roles (D1: Next2Care offers or confirms, the zzp'er takes the last step):
 *  1. planner creates an opdracht → zzp'er sees it in /zzp/open → signs up → admin confirms the placement
 *     → zzp'er sees it in /zzp.
 *  2. hours on a seeded past placement: zzp'er submits → planner "Akkoord" → admin invoiced + paid
 *     → zzp'er sees "Betaald".
 *  3. offer: admin offers → zzp'er accepts.
 * Each chain is serial: a later step needs the earlier one.
 */
import { expect, test } from "@playwright/test";
import { clickAndConfirm, expectToast, openScreen, showMonthOf, strip } from "./support/app";
import { euro, t, timeRange } from "./support/copy";
import { account, seed, shift } from "./support/env";
import { fillOpdracht, pageAs, submitOpdracht } from "./support/forms";

/**
 * Steps of a serial chain: when an earlier step did not pass (e.g. it was fixme because a screen is not
 * built yet), later steps are marked fixme too instead of failing on missing data.
 */
function chain() {
  let passed = 0;
  return {
    step(index: number) {
      test.fixme(passed < index, "TODO: an earlier step of this flow did not run (screen not built yet or failed)");
    },
    done(index: number) {
      passed = Math.max(passed, index + 1);
    },
  };
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

test.describe.serial("opdracht: planner → zzp'er → plaatsing bevestigen", () => {
  const c = chain();
  const when = () => ({ date: addDays(seed().today, 7), start: "09:15", end: "17:15" });
  const dept = () => seed().institutions.demohof.departments.zon.name;

  test("planner creates an opdracht", async ({ browser }) => {
    c.step(0);
    const page = await pageAs(browser, "plannerA");
    await openScreen(page, "/planner/opdrachten/nieuw");
    const w = when();
    await fillOpdracht(page, { department: dept(), functionLabel: t("function.vig"), date: w.date, start: w.start, end: w.end, breakMin: 30, rate: "43,25" });
    await submitOpdracht(page);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectToast(page, new RegExp(t("toast.opdrachtPosted", { date: "§" }).split("§")[0]));
    c.done(0);
  });

  test("zzp'er sees it in /zzp/open with the rate and signs up", async ({ browser }) => {
    c.step(1);
    const page = await pageAs(browser, "lotte");
    await openScreen(page, "/zzp/open");
    const w = when();
    const row = strip(page, timeRange(w.start, w.end), dept());
    await expect(row).toBeVisible();
    await expect(row).toContainText(euro(4325));
    await clickAndConfirm(page, row, t("zzp.open.signupButton"));
    await expectToast(page, t("toast.signedUp"));
    c.done(1);
  });

  test("admin confirms the placement", async ({ browser }) => {
    c.step(2);
    const page = await pageAs(browser, "admin");
    await openScreen(page, "/beheer/aanmeldingen");
    const w = when();
    const group = strip(page, timeRange(w.start, w.end), account("lotte").name);
    await expect(group).toBeVisible();
    await clickAndConfirm(page, group, t("admin.signups.confirm"));
    await expectToast(page, t("toast.placementConfirmed"));
    c.done(2);
  });

  test("zzp'er sees the placed opdracht in /zzp", async ({ browser }) => {
    c.step(3);
    const page = await pageAs(browser, "lotte");
    await openScreen(page, "/zzp");
    const w = when();
    const row = strip(page, timeRange(w.start, w.end), dept());
    await expect(row).toBeVisible();
    await expect(row).toContainText(t("status.geplaatst"));
    c.done(3);
  });
});

test.describe.serial("uren: indienen → akkoord → gefactureerd → betaald", () => {
  const c = chain();
  const p6 = () => shift("p6");
  const inst = () => seed().institutions.proefhaven.name;

  test("zzp'er submits hours for a finished opdracht", async ({ browser }) => {
    c.step(0);
    const page = await pageAs(browser, "sanne");
    await openScreen(page, "/zzp");
    const row = strip(page, timeRange(p6().start, p6().end), seed().institutions.proefhaven.departments.duin.name);
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: t("form.hours.submit") }).or(row.getByRole("link", { name: t("form.hours.submit") })).first().click();
    const form = page.getByRole("dialog").or(page.locator("form").filter({ has: page.getByLabel(t("form.hours.start"), { exact: true }) })).first();
    await expect(form.getByLabel(t("form.hours.start"), { exact: true })).toHaveValue(p6().start);
    await expect(form.getByText(t("form.hours.intro"))).toBeVisible();
    await form.getByRole("button", { name: t("form.hours.submit") }).click();
    await expectToast(page, t("toast.hoursSubmitted"));
    c.done(0);
  });

  test("planner gives akkoord", async ({ browser }) => {
    c.step(1);
    const page = await pageAs(browser, "plannerB");
    await openScreen(page, "/planner/uren");
    const row = strip(page, account("sanne").name);
    await expect(row).toBeVisible();
    await clickAndConfirm(page, row, t("planner.hours.approve"));
    await expectToast(page, t("toast.hoursApproved"));
    c.done(1);
  });

  test("admin marks invoiced, then paid", async ({ browser }) => {
    c.step(2);
    const page = await pageAs(browser, "admin");
    await openScreen(page, "/beheer/uren");
    await showMonthOf(page, p6().date, seed().today);
    const approved = strip(page, account("sanne").name, inst(), t("status.urenAkkoord"));
    await expect(approved).toBeVisible();
    await approved.getByRole("checkbox").first().check();
    await clickAndConfirm(page, page, t("admin.hours.markInvoiced"), /gefactureerd|bevestig/i);
    await expectToast(page, t("toast.markedInvoiced", { count: 1 }));

    const invoiced = strip(page, account("sanne").name, inst(), t("status.gefactureerd"));
    await expect(invoiced).toBeVisible();
    await invoiced.getByRole("checkbox").first().check();
    await clickAndConfirm(page, page, t("admin.hours.markPaid"), /betaald/i);
    await expectToast(page, t("toast.markedPaid", { count: 1 }));
    c.done(2);
  });

  test("zzp'er sees betaald", async ({ browser }) => {
    c.step(3);
    const page = await pageAs(browser, "sanne");
    await openScreen(page, "/zzp/uren");
    await showMonthOf(page, p6().date, seed().today);
    await expect(strip(page, inst(), t("status.betaald"))).toBeVisible();
    c.done(3);
  });
});

test.describe.serial("aanbod: Next2Care biedt aan → zzp'er neemt aan", () => {
  const c = chain();
  const o5 = () => shift("o5");

  test("admin offers the opdracht to a zzp'er", async ({ browser }) => {
    c.step(0);
    const page = await pageAs(browser, "admin");
    await openScreen(page, `/beheer/opdrachten/${o5().id}`);
    const search = page.getByLabel(t("admin.detail.offer.search"));
    if (await search.count()) await search.fill("Daan");
    await clickAndConfirm(page, page, t("admin.detail.offer.button", { name: account("daan").name }), new RegExp(t("admin.detail.offer")));
    await expectToast(page, t("toast.offered", { firstName: "Daan" }));
    await expect(page.getByText(t("status.aangeboden")).first()).toBeVisible();
    c.done(0);
  });

  test("zzp'er sees the offer, reads 'no penalty', accepts", async ({ browser }) => {
    c.step(1);
    const page = await pageAs(browser, "daan");
    await openScreen(page, "/zzp");
    const row = strip(page, timeRange(o5().start, o5().end), seed().institutions.proefhaven.departments.haven.name);
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: t("zzp.offer.view") }).or(row.getByRole("link", { name: t("zzp.offer.view") })).first().click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText(t("zzp.offer.noPenalty"))).toBeVisible();
    await sheet.getByRole("button", { name: t("zzp.offer.accept") }).click();
    await expectToast(page, t("toast.offerAccepted"));
    await page.reload();
    await expect(strip(page, timeRange(o5().start, o5().end), seed().institutions.proefhaven.departments.haven.name)).toContainText(t("status.geplaatst"));
    c.done(1);
  });
});
