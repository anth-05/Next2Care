/**
 * Screenshots of every ui-spec route per role on the untouched seed:
 *   screenshots/<role>/<slug>-390.png (390×844 @2x, phone) and <slug>-1440.png (1440×900), full page, light.
 *   Role homes also get <slug>-390-dark.png and <slug>-1440-dark.png.
 * A screen that is not built yet (404 / "In opbouw") is still captured and marked in the gallery;
 * these tests never fail on that, so the later projects always run. The summary reporter writes index.html.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { test, type Browser } from "@playwright/test";
import { visit, type ScreenState } from "./support/app";
import { authFile, SCREENSHOT_DIR } from "./support/env";
import { resolvePath, ROUTES, type RouteSpec } from "./support/routes";

const VIEWPORTS = [
  { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
] as const;

export interface ShotMeta {
  role: string;
  slug: string;
  title: string;
  path: string;
  as: string | null;
  state: ScreenState | "failed";
  status: number | null;
  finalPath: string | null;
  files: { file: string; width: number; scheme: "light" | "dark" }[];
  error?: string;
}

async function capture(browser: Browser, r: RouteSpec, vp: (typeof VIEWPORTS)[number], scheme: "light" | "dark", meta: ShotMeta) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    colorScheme: scheme,
    reducedMotion: "reduce",
    locale: "nl-NL",
    timezoneId: "Europe/Amsterdam",
    storageState: r.as ? authFile(r.as) : undefined,
  });
  try {
    const page = await context.newPage();
    const info = await visit(page, meta.path);
    if (r.prepare && info.state === "ok") await r.prepare(page);
    // Fonts and late layout settle before the shot.
    await page.evaluate(() => document.fonts.ready).catch(() => undefined);
    const rel = `${r.role}/${r.slug}-${vp.width}${scheme === "dark" ? "-dark" : ""}.png`;
    mkdirSync(resolve(SCREENSHOT_DIR, r.role), { recursive: true });
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, rel), fullPage: true, animations: "disabled", caret: "hide" });
    meta.files.push({ file: rel, width: vp.width, scheme });
    meta.state = info.state;
    meta.status = info.status;
    meta.finalPath = info.finalPath;
  } finally {
    await context.close();
  }
}

for (const r of ROUTES) {
  test(`screenshot ${r.role} ${r.slug}`, async ({ browser }) => {
    const meta: ShotMeta = { role: r.role, slug: r.slug, title: r.title, path: "", as: r.as ?? null, state: "failed", status: null, finalPath: null, files: [] };
    try {
      meta.path = resolvePath(r);
      for (const vp of VIEWPORTS) await capture(browser, r, vp, "light", meta);
      if (r.home) for (const vp of VIEWPORTS) await capture(browser, r, vp, "dark", meta);
    } catch (e) {
      // Recorded, not thrown: a broken capture must not block the functional tests.
      meta.state = "failed";
      meta.error = (e as Error).message.split("\n")[0];
    }
    if (meta.state !== "ok") test.info().annotations.push({ type: "screen-state", description: `${meta.path}: ${meta.state}${meta.error ? ` (${meta.error})` : ""}` });
    mkdirSync(resolve(SCREENSHOT_DIR, ".meta"), { recursive: true });
    writeFileSync(resolve(SCREENSHOT_DIR, ".meta", `${r.role}__${r.slug}.json`), JSON.stringify(meta, null, 2));
  });
}
