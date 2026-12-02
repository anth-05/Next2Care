import type { Metadata } from "next";
import Link from "next/link";
import { dateChip, dayShort, isoWeek, plusDays } from "@/components/planner/format";
import { HoursActions } from "@/components/planner/HoursActions";
import { DIFF_FLAG_MIN, hoursDiff, HoursCompare } from "@/components/planner/hours";
import { StatusPill } from "@/components/planner/StatusPill";
import { srTimeRange, stripStyle } from "@/components/planner/strip";
import { LiveRefresh } from "@/components/shell";
import { Alert, EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { mondayOf, todayInAmsterdam } from "@/server/rules";
import { listInstitutionShifts, type ShiftDTO } from "@/server/services";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("shared.meta.title", { page: t("planner.hours.title") }) };
}

type Search = Promise<Record<string, string | string[] | undefined>>;

/** /planner/uren: hours waiting for "Akkoord" (planned vs submitted) and recently handled hours. */
export default async function PlannerHoursPage({ searchParams }: { searchParams: Search }) {
  const actor = await requireUser("planner");
  const t = await getT();
  const locale = await getLocale();
  const sp = await searchParams;
  const tab = sp.tab === "afgehandeld" ? "done" : "todo";

  if (!actor.institutionId) {
    return (
      <div className="wrap">
        <h1>{t("planner.hours.title")}</h1>
        <Alert kind="info">{t("planner.noInstitution")}</Alert>
      </div>
    );
  }

  const today = todayInAmsterdam(new Date());
  let items: ShiftDTO[];
  if (tab === "todo") {
    items = await listInstitutionShifts(actor, { from: plusDays(today, -400), to: plusDays(today, 1), hoursStatus: "submitted" });
  } else {
    const [approved, returned] = await Promise.all([
      listInstitutionShifts(actor, { from: plusDays(today, -60), to: plusDays(today, 1), hoursStatus: "approved" }),
      listInstitutionShifts(actor, { from: plusDays(today, -60), to: plusDays(today, 1), hoursStatus: "returned" }),
    ]);
    items = [...approved, ...returned].sort((a, b) => (b.hours?.decidedAt ?? "").localeCompare(a.hours?.decidedAt ?? ""));
  }

  // Group per week (Monday), oldest first for the to-do list, newest first for the done list.
  const groups = new Map<string, ShiftDTO[]>();
  for (const s of items) {
    const w = mondayOf(s.date);
    groups.set(w, [...(groups.get(w) ?? []), s]);
  }
  const weeks = [...groups.keys()].sort((a, b) => (tab === "todo" ? a.localeCompare(b) : b.localeCompare(a)));

  return (
    <div className="wrap">
      {tab === "todo" ? <LiveRefresh /> : null}
      <header className="pagehead">
        <div>
          <h1>{t("planner.hours.title")}</h1>
          <p className="muted reading">{t("planner.hours.lead")}</p>
        </div>
      </header>

      <nav className="segtabs" aria-label={t("planner.hours.tabs.label")}>
        <Link href="/planner/uren" aria-current={tab === "todo" ? "page" : undefined}>
          {t("planner.hours.tab.todo")}
          {tab === "todo" && items.length ? <span className="pl-tabbadge">{items.length}</span> : null}
        </Link>
        <Link href="/planner/uren?tab=afgehandeld" aria-current={tab === "done" ? "page" : undefined}>
          {t("planner.hours.tab.done")}
        </Link>
      </nav>

      {items.length === 0 ? (
        <EmptyState title={tab === "todo" ? t("planner.hours.empty") : t("planner.hours.done.empty")} action={<Link href="/planner">{t("nav.planner.planning")}</Link>} />
      ) : (
        <div className="hours-list">
          {weeks.map((w) => (
            <section key={w} aria-labelledby={`hw-${w}`} className="hours-week">
              <h2 id={`hw-${w}`} className="hours-week__h mono">
                {t("common.week", { n: isoWeek(w) })}
              </h2>
              <ul className="hours-rows">
                {groups.get(w)!.map((s) => {
                  const fn = t(`function.${s.function}`);
                  const flagged = Math.abs(hoursDiff(s)) >= DIFF_FLAG_MIN;
                  const summary = `${s.placement?.name ?? ""} · ${fn}, ${s.departmentName} · ${dayShort(s.date, locale)}`;
                  return (
                    <li key={s.id} className={["hours-row", flagged && "hours-row--flag"].filter(Boolean).join(" ")} style={stripStyle(s)}>
                      <div className="hours-row__when">
                        <span className="mono hours-row__date" aria-hidden="true">
                          {dayShort(s.date, locale)}
                        </span>
                        <span className="sr-only">{srTimeRange(t, locale, s)}</span>
                        <Link href={`/planner/opdrachten/${s.id}`} className="hours-row__title">
                          {fn} · {s.departmentName}
                        </Link>
                        <span className="hours-row__who">{s.placement?.name}</span>
                      </div>
                      <div className="hours-row__compare">
                        <HoursCompare s={s} t={t} locale={locale} />
                      </div>
                      <div className="hours-row__act">
                        {tab === "todo" ? (
                          <HoursActions shiftId={s.id} locale={locale} summary={summary} />
                        ) : (
                          <>
                            <StatusPill status={s.displayStatus} label={t(`status.${s.displayStatus}`)} />
                            {s.hours?.decidedAt ? <p className="muted hours-row__decided">{dateChip(s.hours.decidedAt, locale)}</p> : null}
                            {s.hours?.status === "returned" && s.hours.returnNote ? <p className="muted">{t("planner.hours.returnNote", { note: s.hours.returnNote })}</p> : null}
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
