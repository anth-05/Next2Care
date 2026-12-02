/**
 * Every screen from docs/crew/design/ui-spec.md section 4, per role, with the account that views it.
 * Paths with ids are resolved from the seed at runtime (so `--list` works without a database).
 */
import type { Page } from "@playwright/test";
import { t } from "./copy";
import { seed, type AccountKey } from "./env";

export type RoleKey = "public" | "admin" | "planner" | "zzp";

export interface RouteSpec {
  role: RoleKey;
  /** File name part: screenshots/<role>/<slug>-<width>.png */
  slug: string;
  title: string;
  /** Path, or a function of the seed for routes with ids / tokens. */
  path: string | (() => string);
  /** Account whose session is used; undefined = logged out. */
  as?: AccountKey;
  /** Role home: also captured in dark mode. */
  home?: boolean;
  /** Included in the axe scan (main pages per role). */
  axe?: boolean;
  /** Optional step after load (e.g. go to next week). Must not change data. */
  prepare?: (page: Page) => Promise<void>;
}

export const ROUTES: RouteSpec[] = [
  // 4.1 shared / public
  { role: "public", slug: "login", title: "Inloggen", path: "/login", home: true, axe: true },
  { role: "public", slug: "uitnodiging", title: "Uitnodiging (zzp)", path: () => seed().invites.view, axe: true },
  { role: "public", slug: "uitnodiging-verlopen", title: "Uitnodiging verlopen", path: "/uitnodiging/deze-link-bestaat-niet" },
  { role: "public", slug: "wachtwoord-herstellen", title: "Wachtwoord herstellen", path: () => seed().resetPath, axe: true },
  { role: "public", slug: "privacy", title: "Privacyverklaring", path: "/privacy", axe: true },
  { role: "public", slug: "voorwaarden", title: "Voorwaarden", path: "/voorwaarden", axe: true },
  { role: "public", slug: "404", title: "Pagina bestaat niet", path: "/deze-pagina-bestaat-niet" },
  { role: "public", slug: "akkoord", title: "Akkoord voorwaarden (eerste login)", path: "/akkoord", as: "terms", axe: true },

  // 4.2 admin
  { role: "admin", slug: "beheer", title: "Vandaag", path: "/beheer", as: "admin", home: true, axe: true },
  { role: "admin", slug: "beheer-opdrachten", title: "Opdrachten", path: "/beheer/opdrachten", as: "admin", axe: true },
  { role: "admin", slug: "beheer-opdrachten-detail", title: "Opdracht (aanmeldingen)", path: () => `/beheer/opdrachten/${seed().shifts.o3.id}`, as: "admin", axe: true },
  { role: "admin", slug: "beheer-opdrachten-detail-big", title: "Opdracht (BIG-blokkade)", path: () => `/beheer/opdrachten/${seed().shifts.o10.id}`, as: "admin" },
  { role: "admin", slug: "beheer-opdrachten-nieuw", title: "Nieuwe opdracht (beheer)", path: "/beheer/opdrachten/nieuw", as: "admin" },
  { role: "admin", slug: "beheer-aanmeldingen", title: "Aanmeldingen", path: "/beheer/aanmeldingen", as: "admin", axe: true },
  { role: "admin", slug: "beheer-instellingen", title: "Instellingen", path: "/beheer/instellingen", as: "admin", axe: true },
  { role: "admin", slug: "beheer-instellingen-detail", title: "Instelling", path: () => `/beheer/instellingen/${seed().institutions.demohof.id}`, as: "admin" },
  { role: "admin", slug: "beheer-zzp", title: "Zzp'ers", path: "/beheer/zzp", as: "admin", axe: true },
  { role: "admin", slug: "beheer-zzp-detail", title: "Zzp'er (controles)", path: () => `/beheer/zzp/${seed().accounts.sanne.profileId}`, as: "admin" },
  { role: "admin", slug: "beheer-accounts", title: "Accounts", path: "/beheer/accounts", as: "admin", axe: true },
  { role: "admin", slug: "beheer-uren", title: "Uren", path: "/beheer/uren", as: "admin", axe: true },
  { role: "admin", slug: "beheer-logboek", title: "Logboek", path: "/beheer/logboek", as: "admin", axe: true },
  { role: "admin", slug: "beheer-verwijderverzoeken", title: "Verwijderverzoeken", path: "/beheer/verwijderverzoeken", as: "admin", axe: true },
  { role: "admin", slug: "meldingen", title: "Meldingen", path: "/meldingen", as: "admin" },
  { role: "admin", slug: "account", title: "Account", path: "/account", as: "admin" },

  // 4.3 planner
  { role: "planner", slug: "planner", title: "Planning", path: "/planner", as: "plannerA", home: true, axe: true },
  { role: "planner", slug: "planner-volgende-week", title: "Planning volgende week", path: "/planner", as: "plannerA", prepare: clickNextWeek },
  { role: "planner", slug: "planner-opdrachten-nieuw", title: "Nieuwe opdracht", path: "/planner/opdrachten/nieuw", as: "plannerA", axe: true },
  { role: "planner", slug: "planner-opdrachten-detail", title: "Opdracht (geplaatst)", path: () => `/planner/opdrachten/${seed().shifts.o6.id}`, as: "plannerA", axe: true },
  { role: "planner", slug: "planner-opdrachten-detail-open", title: "Opdracht (open)", path: () => `/planner/opdrachten/${seed().shifts.o2.id}`, as: "plannerA" },
  { role: "planner", slug: "planner-uren", title: "Uren", path: "/planner/uren", as: "plannerA", axe: true },
  { role: "planner", slug: "meldingen", title: "Meldingen", path: "/meldingen", as: "plannerA", axe: true },
  { role: "planner", slug: "account", title: "Account", path: "/account", as: "plannerA", axe: true },

  // 4.4 zzp
  { role: "zzp", slug: "zzp", title: "Mijn opdrachten", path: "/zzp", as: "sanne", home: true, axe: true },
  { role: "zzp", slug: "zzp-open", title: "Open opdrachten", path: "/zzp/open", as: "sanne", axe: true },
  { role: "zzp", slug: "zzp-open-big", title: "Open opdrachten (zonder BIG-controle)", path: "/zzp/open", as: "mehmet" },
  { role: "zzp", slug: "zzp-beschikbaarheid", title: "Beschikbaarheid", path: "/zzp/beschikbaarheid", as: "lotte", axe: true },
  { role: "zzp", slug: "zzp-uren", title: "Uren", path: "/zzp/uren", as: "sanne", axe: true },
  { role: "zzp", slug: "zzp-profiel", title: "Profiel", path: "/zzp/profiel", as: "sanne", axe: true },
  { role: "zzp", slug: "meldingen", title: "Meldingen", path: "/meldingen", as: "sanne", axe: true },
  { role: "zzp", slug: "account", title: "Account", path: "/account", as: "sanne" },
];

/** Clicks the week bar's "Volgende week" control (link or button) when the screen has one. */
async function clickNextWeek(page: Page): Promise<void> {
  const next = page.getByRole("link", { name: t("common.nextWeek") }).or(page.getByRole("button", { name: t("common.nextWeek") })).first();
  if (await next.count()) {
    await next.click();
    await page.waitForLoadState("networkidle");
  }
}

export function resolvePath(r: RouteSpec): string {
  return typeof r.path === "function" ? r.path() : r.path;
}

export function routeLabel(r: RouteSpec): string {
  return typeof r.path === "string" ? r.path : r.slug;
}
