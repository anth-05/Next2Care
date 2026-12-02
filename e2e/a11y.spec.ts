/**
 * axe scan (WCAG 2.1 A + AA) of the main page(s) per role, light and dark, desktop and phone width.
 * Every violation is reported in the summary JSON; serious/critical ones fail the test.
 */
import { test } from "@playwright/test";
import { openScreen } from "./support/app";
import { expectNoBlocking, scan } from "./support/axe";
import { authFile } from "./support/env";
import { resolvePath, ROUTES } from "./support/routes";

const VARIANTS = [
  { name: "1440", viewport: { width: 1440, height: 900 }, isMobile: false, colorScheme: "light" as const },
  { name: "390", viewport: { width: 390, height: 844 }, isMobile: true, colorScheme: "light" as const },
];

test.describe("toegankelijkheid (axe)", () => {
  for (const r of ROUTES.filter((x) => x.axe)) {
    for (const v of [...VARIANTS, ...(r.home ? [{ ...VARIANTS[0], name: "1440-dark", colorScheme: "dark" as const }] : [])]) {
      test(`axe ${r.role} ${r.slug} ${v.name}`, async ({ browser }) => {
        const context = await browser.newContext({
          viewport: v.viewport,
          isMobile: v.isMobile,
          colorScheme: v.colorScheme,
          locale: "nl-NL",
          timezoneId: "Europe/Amsterdam",
          storageState: r.as ? authFile(r.as) : undefined,
        });
        try {
          const page = await context.newPage();
          await openScreen(page, resolvePath(r));
          const summary = await scan(page, r.role, `${r.slug}-${v.name}`);
          expectNoBlocking(summary);
        } finally {
          await context.close();
        }
      });
    }
  }
});
