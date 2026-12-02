/**
 * Writes e2e/.output/summary.json (per test: passed / failed / fixme / skipped, axe violations per page,
 * screenshot states) and e2e/.output/screenshots/index.html (the gallery). Both are published to the
 * `ci-screenshots` branch by .github/workflows/e2e.yml, even when tests fail.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { FullResult, Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import type { AxeSummary } from "./support/axe";
import { OUTPUT_DIR, SCREENSHOT_DIR } from "./support/env";
import type { ShotMeta } from "./screenshots.spec";

type Outcome = "passed" | "failed" | "fixme" | "skipped" | "flaky";

interface TestRow {
  project: string;
  file: string;
  title: string;
  outcome: Outcome;
  durationMs: number;
  note?: string;
  error?: string;
}

export default class SummaryReporter implements Reporter {
  private rows = new Map<string, TestRow>();
  private axe: AxeSummary[] = [];
  private started = new Date();

  onTestEnd(test: TestCase, result: TestResult): void {
    const fixme = test.annotations.find((a) => a.type === "fixme");
    let outcome: Outcome;
    if (result.status === "skipped") outcome = fixme ? "fixme" : "skipped";
    else if (result.status === "passed") outcome = result.retry > 0 ? "flaky" : "passed";
    else outcome = "failed";
    const project = test.parent.project()?.name ?? "";
    const note = [fixme?.description, ...test.annotations.filter((a) => a.type === "screen-state").map((a) => a.description)].filter(Boolean).join("; ") || undefined;
    this.rows.set(test.id, {
      project,
      file: test.location.file.replace(/^.*\/e2e\//, "e2e/"),
      title: test.titlePath().slice(2).join(" › "),
      outcome,
      durationMs: result.duration,
      note,
      error: result.error?.message?.split("\n").slice(0, 6).join("\n"),
    });
    for (const a of result.attachments) {
      if (a.name === "axe-results" && a.body) {
        try {
          this.axe.push(JSON.parse(a.body.toString("utf8")) as AxeSummary);
        } catch {
          /* ignore broken attachment */
        }
      }
    }
  }

  onEnd(result: FullResult): void {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    const tests = [...this.rows.values()];
    const count = (o: Outcome) => tests.filter((x) => x.outcome === o).length;
    const shots = readShots();
    const summary = {
      status: result.status,
      startedAt: this.started.toISOString(),
      finishedAt: new Date().toISOString(),
      commit: process.env.GITHUB_SHA ?? null,
      runUrl: process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : null,
      totals: { tests: tests.length, passed: count("passed"), failed: count("failed"), fixme: count("fixme"), skipped: count("skipped"), flaky: count("flaky") },
      axe: this.axe.map((a) => ({
        page: a.page,
        role: a.role,
        url: a.url,
        counts: countImpacts(a),
        violations: a.violations,
      })),
      screenshots: shots.map((s) => ({ role: s.role, slug: s.slug, path: s.path, state: s.state, status: s.status, files: s.files.map((f) => f.file), error: s.error })),
      tests,
    };
    writeFileSync(resolve(OUTPUT_DIR, "summary.json"), JSON.stringify(summary, null, 2));
    if (shots.length) writeFileSync(resolve(SCREENSHOT_DIR, "index.html"), gallery(shots, summary.totals, summary.commit));
    console.log(
      `\ne2e summary: ${summary.totals.passed} passed, ${summary.totals.failed} failed, ${summary.totals.fixme} fixme, ${summary.totals.skipped} skipped; ` +
        `axe pages ${summary.axe.length} (serious/critical on ${summary.axe.filter((a) => a.counts.serious + a.counts.critical > 0).length}); screenshots ${shots.reduce((n, s) => n + s.files.length, 0)}\n`,
    );
  }
}

function countImpacts(a: AxeSummary) {
  const c = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const v of a.violations) if (v.impact && v.impact in c) c[v.impact as keyof typeof c]++;
  return c;
}

function readShots(): ShotMeta[] {
  const dir = resolve(SCREENSHOT_DIR, ".meta");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(resolve(dir, f), "utf8")) as ShotMeta);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const ROLE_ORDER = ["public", "admin", "planner", "zzp"];
const STATE_LABEL: Record<string, string> = { ok: "ok", placeholder: "In opbouw", missing: "404 / nog niet gebouwd", error: "serverfout", failed: "capture mislukt" };

function gallery(shots: ShotMeta[], totals: Record<string, number>, commit: string | null): string {
  const roles = ROLE_ORDER.filter((r) => shots.some((s) => s.role === r));
  const sections = roles
    .map((role) => {
      const items = shots
        .filter((s) => s.role === role)
        .map((s) => {
          const figs = s.files
            .map((f) => `<figure class="w${f.width}${f.scheme === "dark" ? " dark" : ""}"><a href="${esc(f.file)}"><img loading="lazy" src="${esc(f.file)}" alt="${esc(`${s.title}, ${f.width}px ${f.scheme}`)}"></a><figcaption>${f.width}px${f.scheme === "dark" ? " · donker" : ""}</figcaption></figure>`)
            .join("");
          return `<article id="${esc(`${role}-${s.slug}`)}"><header><h3>${esc(s.title)}</h3><code>${esc(s.path || s.slug)}</code>${s.as ? `<span class="as">als ${esc(s.as)}</span>` : ""}<span class="state ${esc(s.state)}">${esc(STATE_LABEL[s.state] ?? s.state)}${s.status ? ` · HTTP ${s.status}` : ""}</span></header>${s.error ? `<p class="err">${esc(s.error)}</p>` : ""}<div class="shots">${figs}</div></article>`;
        })
        .join("");
      return `<section><h2>${esc(role)}</h2>${items}</section>`;
    })
    .join("");
  const nav = roles.map((r) => `<a href="#${r}">${r}</a>`).join(" · ");
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Screenshots · Next2Care Planning</title>
<style>
:root{--bg:#F3F4F8;--surface:#fff;--ink:#0F1322;--muted:#596075;--line:#DCDFE8;--ok:#186A36;--warn:#8A4D00;--bad:#B3261E}
@media (prefers-color-scheme:dark){:root{--bg:#0F1322;--surface:#171C2E;--ink:#E9EBF3;--muted:#9BA2B7;--line:#272D44;--ok:#6FD194;--warn:#F0A94A;--bad:#FF8A80}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
.top{background:#0F1322;color:#fff;padding:16px 24px}.top p{margin:4px 0 0;color:#AAB0C4;font-size:14px}.top a{color:#7FD3DF}
main{max-width:1600px;margin:0 auto;padding:16px}h2{text-transform:uppercase;letter-spacing:.08em;font-size:14px;color:var(--muted);margin:32px 0 8px}
article{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:16px;margin:0 0 16px}
article header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline}h3{margin:0;font-size:18px}code,.as{color:var(--muted);font-size:14px}
.state{font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;border:1px solid currentColor}.state.ok{color:var(--ok)}.state.placeholder,.state.missing{color:var(--warn)}.state.error,.state.failed{color:var(--bad)}
.err{color:var(--bad);font-size:14px}.shots{display:flex;gap:16px;align-items:flex-start;overflow-x:auto;margin-top:12px}
figure{margin:0;flex:none}figure img{display:block;border:1px solid var(--line);border-radius:6px;max-height:720px;width:auto}figure.w390 img{width:195px;height:auto;max-height:none}figure.w1440 img{width:560px;height:auto;max-height:none}
figcaption{font-size:12px;color:var(--muted)}
</style></head><body>
<div class="top"><strong>NEXT2CARE Planning · screenshots</strong><p>${commit ? `commit ${esc(commit.slice(0, 7))} · ` : ""}${totals.passed} passed · ${totals.failed} failed · ${totals.fixme} fixme · ${nav}</p></div>
<main>${sections.replace(/<section><h2>(\w+)<\/h2>/g, '<section id="$1"><h2>$1</h2>')}</main></body></html>
`;
}
