/** Logs in each seeded account once through the real login form and stores the session. */
import { expect, test as setup } from "@playwright/test";
import { login } from "./support/app";
import { authFile, type AccountKey } from "./support/env";

const HOMES: [AccountKey, RegExp][] = [
  ["admin", /^\/beheer/],
  ["plannerA", /^\/planner/],
  ["plannerB", /^\/planner/],
  ["sanne", /^\/zzp/],
  ["mehmet", /^\/zzp/],
  ["lotte", /^\/zzp/],
  ["daan", /^\/zzp/],
  ["terms", /^\/akkoord/], // has not acknowledged the terms yet
];

for (const [key, home] of HOMES) {
  setup(`log in as ${key}`, async ({ page }) => {
    await login(page, key);
    expect(new URL(page.url()).pathname).toMatch(home);
    await page.context().storageState({ path: authFile(key) });
  });
}
