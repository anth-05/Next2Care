/**
 * axe-core scan (WCAG 2.1 A/AA) with results attached to the test as JSON ("axe-results"), which the
 * summary reporter collects per page. Serious and critical violations fail the test.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

export interface AxeSummary {
  page: string;
  role: string;
  url: string;
  violations: { id: string; impact: string | null; help: string; helpUrl: string; nodes: number; targets: string[] }[];
}

export const BLOCKING_IMPACTS = ["serious", "critical"];

export async function scan(page: Page, role: string, name: string): Promise<AxeSummary> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary: AxeSummary = {
    page: name,
    role,
    url: new URL(page.url()).pathname,
    violations: results.violations.map((v) => ({
      id: v.id,
      impact: v.impact ?? null,
      help: v.help,
      helpUrl: v.helpUrl,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 5).map((n) => n.target.join(" ")),
    })),
  };
  await test.info().attach("axe-results", { body: JSON.stringify(summary, null, 2), contentType: "application/json" });
  return summary;
}

export function expectNoBlocking(summary: AxeSummary): void {
  const blocking = summary.violations.filter((v) => v.impact && BLOCKING_IMPACTS.includes(v.impact));
  const text = blocking.map((v) => `${v.impact} ${v.id} (${v.nodes}×): ${v.help} → ${v.targets.join(" | ")}`).join("\n");
  expect(blocking, `Serious/critical axe violations on ${summary.url}:\n${text}`).toEqual([]);
}
