import Link from "next/link";
import { LiveRefresh } from "@/components/shell";
import { SignupActions } from "@/components/zzp/SignupActions";
import { DayGroup, groupByDate, ZzpStrip } from "@/components/zzp/ZzpStrip";
import { getLocale, getT } from "@/i18n";
import type { CareFunction } from "@/lib/constants";
import { addDays, mondayOf } from "@/server/rules";
import { getZzpProfile, listOpenForZzp } from "@/server/services";
import { requireUser } from "@/server/session";
import { loadTerms, today as todayStr } from "../_lib/context";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t("zzp.open.title")} · ${t("common.appName")}` };
}

type Period = "all" | "week" | "next";
type Search = { periode?: string; instelling?: string; functie?: string; urgent?: string };

/** Build a filter URL that keeps the other filters (GET links: work without JS, shareable, back button). */
function href(cur: Search, change: Partial<Search>): string {
  const q = new URLSearchParams();
  const merged = { ...cur, ...change };
  for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `/zzp/open?${s}` : "/zzp/open";
}

/**
 * Open opdrachten that match the zzp'er's functies (ui-spec 4.4). Strip order: rate › time › functie ›
 * instelling · afdeling › address + Route › status › cancellation one-liner › Aanmelden or the reason it
 * is blocked. Urgent ones first, then per day. Filters: period, instelling, functie, urgent only.
 */
export default async function OpenPage({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await requireUser("zzp");
  const t = await getT();
  const locale = await getLocale();
  const sp = await searchParams;
  const cur: Search = { periode: sp.periode, instelling: sp.instelling, functie: sp.functie, urgent: sp.urgent };
  const [all, profile, terms] = await Promise.all([listOpenForZzp(actor), getZzpProfile(actor), loadTerms(actor, locale)]);
  const today = todayStr();

  const period: Period = sp.periode === "week" || sp.periode === "next" ? sp.periode : "all";
  const monday = mondayOf(today);
  const range: [string, string] | null = period === "week" ? [today, addDays(monday, 6)] : period === "next" ? [addDays(monday, 7), addDays(monday, 13)] : null;
  const institutions = [...new Map(all.map((s) => [s.institutionId, s.institutionName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const functions = [...new Set(all.map((s) => s.function))] as CareFunction[];
  const inst = institutions.some(([id]) => id === sp.instelling) ? sp.instelling : undefined;
  const fn = functions.includes(sp.functie as CareFunction) ? (sp.functie as CareFunction) : undefined;
  const urgentOnly = sp.urgent === "1";

  const items = all.filter(
    (s) => (!range || (s.date >= range[0] && s.date <= range[1])) && (!inst || s.institutionId === inst) && (!fn || s.function === fn) && (!urgentOnly || s.urgent),
  );
  // Urgent first (actionable ones before blocked ones), then the rest per day.
  const urgent = items.filter((s) => s.urgent && s.mySignup?.status !== "pending").sort((a, b) => Number(Boolean(a.blockedReason)) - Number(Boolean(b.blockedReason)));
  const rest = items.filter((s) => !urgent.includes(s));
  const filtered = Boolean(range || inst || fn || urgentOnly);

  const strip = (s: (typeof items)[number], opts: { showDate?: boolean; level?: 3 | 4 }) => (
    <ZzpStrip
      key={s.id}
      s={s}
      locale={locale}
      showDate={opts.showDate}
      headingLevel={opts.level}
      muted={Boolean(s.blockedReason) && s.mySignup?.status !== "pending"}
      href={`/zzp/opdrachten/${s.id}`}
      freeCancelHours={terms.freeCancelHours}
      showTerms
      actions={
        <SignupActions
          shiftId={s.id}
          pending={s.mySignup?.status === "pending"}
          pendingRateCents={s.mySignup?.rateCents ?? null}
          blockedReason={s.blockedReason}
          ownRateCents={profile.ownRateCents}
          rateCents={s.rateCents}
        />
      }
    />
  );

  const chip = (label: string, active: boolean, to: string) => (
    <Link className="zchip" href={to} aria-current={active ? "true" : undefined} scroll={false}>
      {label}
    </Link>
  );

  return (
    <div className="zwrap zwrap--split">
      <LiveRefresh />
      <header className="zhead zsplit__head">
        <p className="eyebrow">{t("header.role.zzp")}</p>
        <h1>{t("zzp.open.title")}</h1>
        <p className="zsection__lead">{t("zzp.open.lead")}</p>
      </header>

      <aside className="zfilters" aria-labelledby="filters-title">
        <h2 id="filters-title" className="sr-only">
          {t("zzp.open.filter.title")}
        </h2>
        <div className="zfilters__group" role="group" aria-label={t("zzp.open.filter.period")}>
          <span className="zfilters__label" aria-hidden="true">
            {t("zzp.open.filter.period")}
          </span>
          <div className="zchips">
            {chip(t("zzp.open.filter.all"), period === "all", href(cur, { periode: undefined }))}
            {chip(t("zzp.open.filter.thisWeek"), period === "week", href(cur, { periode: "week" }))}
            {chip(t("zzp.open.filter.nextWeek"), period === "next", href(cur, { periode: "next" }))}
            {chip(t("zzp.open.filter.urgentOnly"), urgentOnly, href(cur, { urgent: urgentOnly ? undefined : "1" }))}
          </div>
        </div>
        {institutions.length > 1 ? (
          <div className="zfilters__group" role="group" aria-label={t("zzp.open.filter.institution")}>
            <span className="zfilters__label" aria-hidden="true">
              {t("zzp.open.filter.institution")}
            </span>
            <div className="zchips">
              {chip(t("zzp.open.filter.institution.all"), !inst, href(cur, { instelling: undefined }))}
              {institutions.map(([id, name]) => chip(name, inst === id, href(cur, { instelling: id })))}
            </div>
          </div>
        ) : null}
        {functions.length > 1 ? (
          <div className="zfilters__group" role="group" aria-label={t("zzp.open.filter.function")}>
            <span className="zfilters__label" aria-hidden="true">
              {t("zzp.open.filter.function")}
            </span>
            <div className="zchips">
              {chip(t("zzp.open.filter.function.all"), !fn, href(cur, { functie: undefined }))}
              {functions.map((f) => chip(t(`function.${f}`), fn === f, href(cur, { functie: f })))}
            </div>
          </div>
        ) : null}
        {filtered ? (
          <Link className="zlinkbtn" href="/zzp/open" scroll={false}>
            {t("zzp.open.filter.clear")}
          </Link>
        ) : null}
      </aside>

      <div className="zsplit__main">
        <p className="zresult num" role="status">
          {t("zzp.open.count", { count: items.length })}
        </p>
        {!all.length ? (
          <div className="zempty">
            <p>{t("zzp.open.empty")}</p>
            <p className="zempty__sub">{t("zzp.open.empty.why")}</p>
            <Link className="btn btn--secondary" href="/zzp/beschikbaarheid">
              {t("zzp.home.availabilityLink")}
            </Link>
          </div>
        ) : !items.length ? (
          <div className="zempty">
            <p>{t("zzp.open.emptyFiltered")}</p>
            <Link className="btn btn--secondary" href="/zzp/open" scroll={false}>
              {t("zzp.open.filter.clear")}
            </Link>
          </div>
        ) : null}

        {urgent.length ? (
          <section className="zsection" aria-labelledby="sec-urgent">
            <h2 id="sec-urgent" className="zsection__title">
              {t("zzp.open.urgentTitle")} <span className="zcount num">{urgent.length}</span>
            </h2>
            <div className="zlist">{urgent.map((s) => strip(s, { showDate: true }))}</div>
          </section>
        ) : null}

        {rest.length ? (
          <section className="zsection" aria-labelledby="sec-all">
            <h2 id="sec-all" className={urgent.length ? "zsection__title" : "sr-only"}>
              {t("zzp.open.allTitle")}
            </h2>
            <div className="zdays">
              {groupByDate(rest).map(([date, list]) => (
                <DayGroup key={date} date={date} today={today} locale={locale}>
                  {list.map((s) => strip(s, { level: 4 }))}
                </DayGroup>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
