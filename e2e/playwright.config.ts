/**
 * Playwright config for the Next2Care e2e suite. Runs against `next start` on a built app with a seeded
 * test database (see docs/ARCHITECTURE.md, "End-to-end tests").
 *
 * Projects run in a chain (workers: 1, the specs share one database):
 *   setup   → logs in every test account once and stores the sessions (e2e/.output/auth/*.json)
 *   capture → screenshots of every ui-spec route on the untouched seed (never fails on a missing screen)
 *   e2e     → auth, role guards, happy/sad flows, axe scans (these change data, so they run last)
 */
import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import { BASE_URL, OUTPUT_DIR, PORT, ROOT } from "./support/env";

const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: __dirname,
  outputDir: resolve(OUTPUT_DIR, "test-results"),
  fullyParallel: false,
  workers: 1,
  retries: 0, // flows change data and are not repeatable within one seed
  forbidOnly: CI,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: resolve(OUTPUT_DIR, "report"), open: "never" }],
    [resolve(__dirname, "summary-reporter.ts")],
  ],
  use: {
    baseURL: BASE_URL,
    locale: "nl-NL",
    timezoneId: "Europe/Amsterdam",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts$/ },
    { name: "capture", testMatch: /screenshots\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"] } },
    {
      name: "e2e",
      testMatch: /(auth|flows|sad-flows|a11y)\.spec\.ts$/,
      dependencies: ["capture"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx next start -p ${PORT}`,
        cwd: ROOT,
        url: `${BASE_URL}/api/health`,
        reuseExistingServer: !CI,
        timeout: 120_000,
        stdout: "pipe",
        stderr: "pipe",
      },
});
