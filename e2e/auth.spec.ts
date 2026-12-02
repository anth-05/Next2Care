/**
 * Login/logout per role, generic error, lockout, invite → password → terms → role home,
 * first-login terms gate, role guards.
 */
import { expect, test } from "@playwright/test";
import { fillLogin, login, logout } from "./support/app";
import { exact, t } from "./support/copy";
import { account, authFile, password, seed, type AccountKey } from "./support/env";

const ROLE_HOME: { key: AccountKey; home: string }[] = [
  { key: "admin", home: "/beheer" },
  { key: "plannerA", home: "/planner" },
  { key: "sanne", home: "/zzp" },
];

test.describe("inloggen en uitloggen", () => {
  for (const { key, home } of ROLE_HOME) {
    test(`${key} logs in, lands on ${home}, logs out`, async ({ page }) => {
      await login(page, key);
      await expect(page).toHaveURL(new RegExp(`${home}(/|\\?|$)`));
      await expect(page.getByText(t(`header.role.${account(key).role}`, { institution: "" }).replace(/ · $/, "")).filter({ visible: true }).first()).toBeVisible();
      await logout(page);
      await expect(page).toHaveURL(/\/login/);
      // The session is gone: the role home sends us back to the login page.
      await page.goto(home);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("wrong password and unknown e-mail show the same generic error", async ({ page }) => {
    await page.goto("/login");
    await fillLogin(page, account("wrongpw").email, "dit is niet het wachtwoord");
    const alert = page.getByRole("alert").filter({ hasText: t("login.error.invalid") });
    await expect(alert).toBeVisible();
    await fillLogin(page, "niemand-hier@demo.invalid", "dit is niet het wachtwoord");
    await expect(page.getByRole("alert").filter({ hasText: t("login.error.invalid") })).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("lockout after 5 failed attempts, also for the right password", async ({ page }) => {
    await page.goto("/login");
    for (let i = 0; i < 5; i++) {
      await fillLogin(page, account("lockout").email, `fout wachtwoord nummer ${i}`);
      await expect(page.getByRole("alert").filter({ hasText: t("login.error.invalid") })).toBeVisible();
    }
    await fillLogin(page, account("lockout").email, password());
    await expect(page.getByRole("alert").filter({ hasText: t("login.error.locked") })).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("uitnodiging", () => {
  const cases = [
    { key: "zzp" as const, home: "/zzp", intro: "invite.intro.zzp" },
    { key: "planner" as const, home: "/planner", intro: null },
    { key: "admin" as const, home: "/beheer", intro: "invite.intro.admin" },
  ];
  for (const c of cases) {
    test(`invite link (${c.key}) → set password → terms → role home`, async ({ page }) => {
      await page.goto(seed().invites[c.key]);
      await expect(page.getByRole("heading", { name: t("invite.title") })).toBeVisible();
      if (c.intro) await expect(page.getByText(t(c.intro))).toBeVisible();
      if (c.key === "zzp") await expect(page.getByRole("heading", { name: t("onboarding.zzp.title") })).toBeVisible();
      const pw = "een nieuwe zin voor de test 77";
      await page.getByLabel(t("invite.password"), { exact: true }).fill(pw);
      await page.getByLabel(t("invite.passwordRepeat"), { exact: true }).fill(pw);
      // Without the terms checkbox the account is not created.
      await page.getByRole("button", { name: t("invite.submit") }).click();
      await expect(page.getByText(t("terms.error.unchecked")).first()).toBeVisible();
      await page.getByRole("checkbox", { name: new RegExp(t("terms.checkbox")) }).check();
      await page.getByRole("button", { name: t("invite.submit") }).click();
      await expect(page).toHaveURL(new RegExp(`${c.home}(/|\\?|$)`));
      // The link works only once.
      await page.goto(seed().invites[c.key]);
      await expect(page.getByRole("heading", { name: t("invite.expired.title") })).toBeVisible();
    });
  }

  test("unknown invite link shows the expired state", async ({ page }) => {
    await page.goto("/uitnodiging/bestaat-niet-123");
    await expect(page.getByRole("heading", { name: t("invite.expired.title") })).toBeVisible();
  });
});

test.describe("voorwaarden bij eerste login", () => {
  test.use({ storageState: authFile("terms") });
  test("terms gate: checkbox required, then role home", async ({ page }) => {
    await page.goto("/planner");
    await expect(page).toHaveURL(/\/akkoord/);
    await expect(page.getByRole("heading", { name: t("terms.title") })).toBeVisible();
    await page.getByRole("button", { name: t("terms.submit") }).click();
    await expect(page.getByText(exact("terms.error.unchecked"))).toBeVisible();
    await page.getByRole("checkbox", { name: t("terms.checkbox") }).check();
    await page.getByRole("button", { name: t("terms.submit") }).click();
    await expect(page).toHaveURL(/\/planner/);
  });
});

test.describe("rolbewaking", () => {
  const guards: { as: AccountKey; forbidden: string[]; home: string }[] = [
    { as: "sanne", forbidden: ["/beheer", "/beheer/opdrachten", "/beheer/uren", "/planner", "/planner/uren", "/planner/opdrachten/nieuw"], home: "/zzp" },
    { as: "plannerA", forbidden: ["/beheer", "/beheer/aanmeldingen", "/beheer/accounts", "/zzp", "/zzp/open"], home: "/planner" },
    { as: "admin", forbidden: ["/zzp", "/zzp/uren", "/planner"], home: "/beheer" },
  ];
  for (const g of guards) {
    test.describe(g.as, () => {
      test.use({ storageState: authFile(g.as) });
      for (const path of g.forbidden) {
        test(`${g.as} cannot open ${path}`, async ({ page }) => {
          const res = await page.goto(path);
          const final = new URL(page.url()).pathname;
          const redirectedHome = final === g.home || final.startsWith(`${g.home}/`);
          const denied = res?.status() === 404 || res?.status() === 403 || (await page.getByRole("heading", { name: new RegExp(`${t("error.404.title")}|${t("error.403.title")}`) }).count()) > 0;
          expect(redirectedHome || denied, `${g.as} opened ${path} and ended on ${final} (HTTP ${res?.status()})`).toBe(true);
          expect(final.startsWith(path) && !denied).toBe(false);
        });
      }
    });
  }

  test("logged out: role pages go to /login", async ({ page }) => {
    for (const path of ["/beheer", "/planner", "/zzp"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/login/);
    }
  });
});
