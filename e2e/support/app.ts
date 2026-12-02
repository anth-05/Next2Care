/**
 * Page helpers shared by the specs: login, opening a screen that may not be built yet, finding an
 * opdracht strip, dialogs and toasts. Locators are accessible (role/label/text) and use the app copy.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { exact, t } from "./copy";
import { account, password, STRICT, type AccountKey } from "./env";

export type ScreenState = "ok" | "placeholder" | "missing" | "error";

export interface ScreenInfo {
  status: number | null;
  state: ScreenState;
  finalPath: string;
}

/** Log in through the real form and wait until we left /login. */
export async function login(page: Page, key: AccountKey, pw: string = password()): Promise<void> {
  await page.goto("/login");
  await page.getByLabel(t("login.email")).fill(account(key).email);
  await page.getByLabel(t("login.password"), { exact: true }).fill(pw);
  await page.getByRole("button", { name: t("login.submit") }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

/** "Uitloggen" sits in the header, or inside the account menu (ui-spec 3.1). */
export async function logout(page: Page): Promise<void> {
  const direct = page.getByRole("button", { name: t("header.logout") }).or(page.getByRole("menuitem", { name: t("header.logout") }));
  if (!(await direct.first().isVisible())) {
    await page.getByRole("button", { name: new RegExp(`${t("header.account.menu")}|${t("header.account")}`) }).first().click();
  }
  await direct.first().click();
  await page.waitForURL(/\/login/);
}

export async function fillLogin(page: Page, email: string, pw: string): Promise<void> {
  await page.getByLabel(t("login.email")).fill(email);
  await page.getByLabel(t("login.password"), { exact: true }).fill(pw);
  await page.getByRole("button", { name: t("login.submit") }).click();
}

/** Navigate and classify: built screen, "In opbouw" placeholder, 404, or server error. */
export async function visit(page: Page, path: string): Promise<ScreenInfo> {
  const res = await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  const status = res?.status() ?? null;
  const finalPath = new URL(page.url()).pathname;
  let state: ScreenState = "ok";
  if (status === 404 || (await page.getByRole("heading", { name: t("error.404.title") }).count())) state = "missing";
  else if (status !== null && status >= 500) state = "error";
  else if (await page.getByText(exact("shell.placeholder.eyebrow")).count()) state = "placeholder";
  return { status, state, finalPath };
}

/**
 * Open a screen a test depends on. When the screen is not built yet (404 or the "In opbouw" placeholder),
 * the test is marked fixme (TODO: screen not landed) instead of failing; E2E_STRICT=true makes it fail.
 */
export async function openScreen(page: Page, path: string): Promise<ScreenInfo> {
  const info = await visit(page, path);
  if (info.state === "missing" || info.state === "placeholder") {
    const why = `TODO: ${path} is ${info.state === "missing" ? "not built yet (404)" : 'still the "In opbouw" placeholder'}`;
    if (STRICT) throw new Error(why);
    test.info().annotations.push({ type: "screen-missing", description: path });
    test.fixme(true, why);
  }
  expect(info.state, `${path} returned HTTP ${info.status}`).not.toBe("error");
  return info;
}

/**
 * One opdracht strip (or table row / review group) containing all given texts. Strips are rows on the
 * "overdrachtsbord", so we look at list items, articles, table rows and elements with a strip class,
 * and take the innermost match.
 */
export function strip(scope: Page | Locator, ...texts: (string | RegExp)[]): Locator {
  let loc = scope.locator('li, article, tr, [role="listitem"], [role="row"], [role="article"], [class*="strip"], [class*="row"], [data-shift-id]');
  for (const text of texts) loc = loc.filter({ hasText: text });
  return loc.last();
}

/** Click a button by name in the scope; then, if a dialog opened that repeats the action, confirm it there. */
export async function clickAndConfirm(page: Page, scope: Page | Locator, name: string | RegExp, confirmName: string | RegExp = name): Promise<void> {
  await scope.getByRole("button", { name }).first().click();
  const dialog = page.getByRole("dialog");
  const appeared = await dialog
    .first()
    .waitFor({ state: "visible", timeout: 1500 })
    .then(() => true)
    .catch(() => false);
  if (appeared) {
    await dialog.getByRole("button", { name: confirmName }).last().click();
    await expect(dialog).toHaveCount(0, { timeout: 10_000 });
  }
}

/** A toast (role="status") or any visible confirmation text. */
export async function expectToast(page: Page, text: string | RegExp): Promise<void> {
  await expect(page.getByRole("status").filter({ hasText: text }).or(page.getByText(text)).first()).toBeVisible({ timeout: 10_000 });
}

/** Select an <option> by value or by visible label (regex allowed). */
export async function choose(select: Locator, value: string, label?: RegExp): Promise<void> {
  const options = await select.locator("option").evaluateAll((els) => els.map((e) => ({ value: (e as HTMLOptionElement).value, label: e.textContent?.trim() ?? "" })));
  const hit = options.find((o) => o.value === value) ?? options.find((o) => (label ? label.test(o.label) : o.label === value));
  if (!hit) throw new Error(`No option ${value} / ${label} in ${JSON.stringify(options)}`);
  await select.selectOption(hit.value);
}

/** Pick a choice in a segmented control: radio, pressed-button or select, whichever the screen uses. */
export async function pickChoice(scope: Page | Locator, groupLabel: string, choiceLabel: string): Promise<void> {
  const radio = scope.getByRole("radio", { name: choiceLabel, exact: true });
  if (await radio.count()) return radio.first().check();
  const select = scope.getByLabel(groupLabel, { exact: true });
  if ((await select.count()) && (await select.first().evaluate((e) => e.tagName === "SELECT"))) return choose(select.first(), choiceLabel, new RegExp(`^${choiceLabel}$`));
  await scope.getByRole("button", { name: choiceLabel, exact: true }).first().click();
}

/** On month-based screens, step back one month when the date is not in the current month. */
export async function showMonthOf(page: Page, date: string, today: string): Promise<void> {
  if (date.slice(0, 7) === today.slice(0, 7)) return;
  const prev = page.getByRole("link", { name: t("common.prevMonth") }).or(page.getByRole("button", { name: t("common.prevMonth") }));
  await prev.first().click();
  await page.waitForLoadState("networkidle").catch(() => undefined);
}
