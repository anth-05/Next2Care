import type { Metadata } from "next";
import Link from "next/link";
import { DepartmentFilter } from "@/components/planner/DepartmentFilter";
import { isoWeek, plusDays, weekRange } from "@/components/planner/format";
import { Icon } from "@/components/planner/icons";
import { countWeek, DayRow, FillBar, matchesFilter, StatLine, WEEK_FILTERS, type WeekFilter } from "@/components/planner/week";
import { LiveRefresh } from "@/components/shell";
import { Alert } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { mondayOf, todayInAmsterdam } from "@/server/rules";
import { listInstitutions, listPlannerWeek } from "@/server/services";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("shared.meta.title", { page: t("planner.home.title") }) };
}

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** /planner: week overview of the own institution (ui-spec 3.4, 4.3). */
export default async function PlannerWeekPage({ searchParams }: { searchParams: Search }) {
  const actor = await requireUser("planner");
  const t = await getT();
  const locale = await getLocale();
  const sp = await searchParams;

  if (!actor.institutionId) {
    return (
      <div className="wrap">
        <h1>{t("planner.home.title")}</h1>
        <Alert kind="info">{t("planner.noInstitution")}</Alert>
      </div>
    );
  }

  const today = todayInAmsterdam(new Date());
  const weekParam = one(sp.week);
  const weekOf = /^\d{4}-\d{2}-\d{2}$/.test(weekParam) ? weekParam : today;
  const deptParam = one(sp.afdeling);
  const filterParam = one(sp.status) as WeekFilter;
  const filter = WEEK_FILTERS.includes(filterParam) ? filterParam : null;

  const [institution] = await listInstitutions(actor);
  const departments = institution.departments.filter((d) => d.active || d.id === deptParam);
  const departmentId = departments.some((d) => d.id === deptParam) ? deptParam : "";
  const week = await listPlannerWeek(actor, { weekOf, departmentId: departmentId || undefined });

  const monday = week.weekStart;
  const thisMonday = mondayOf(today);
  const counts = countWeek(week.shifts);
  const href = (opts: { week?: string; status?: WeekFilter | null }) => {
    const q = new URLSearchParams();
    const w = opts.week ?? monday;
    if (w !== thisMonday) q.set("week", w);
    if (departmentId) q.set("afdeling", departmentId);
    const st = opts.status === undefined ? filter : opts.status;
    if (st) q.set("status", st);
    const s = q.toString();
    return s ? `/planner?${s}` : "/planner";
  };
  const visible = week.shifts.filter((s) => matchesFilter(s, filter));
  const canCreate = departments.some((d) => d.active);

  return (
    <div className="wrap pl-week">
      <LiveRefresh />
      <header className="pagehead">
        <div>
          <p className="eyebrow">{t("planner.home.eyebrow", { institution: institution.name })}</p>
          <h1>{t("planner.home.title")}</h1>
        </div>
        {canCreate ? (
          <Link href="/planner/opdrachten/nieuw" className="btn btn--primary pagehead__primary">
            <Icon name="plus" size={20} />
            {t("planner.home.newButton")}
          </Link>
        ) : null}
      </header>

      {!canCreate ? <Alert kind="info">{t("planner.noDepartments")}</Alert> : null}

      <div className="weekbar">
        <div className="weekbar__nav">
          <Link href={href({ week: plusDays(monday, -7) })} className="iconbtn" aria-label={t("common.prevWeek")}>
            <Icon name="chevronLeft" />
          </Link>
          <h2 className="weekbar__title mono" aria-live="polite">
            {t("planner.home.weekRange", { n: isoWeek(monday), range: weekRange(week.days, locale) })}
          </h2>
          <Link href={href({ week: plusDays(monday, 7) })} className="iconbtn" aria-label={t("common.nextWeek")}>
            <Icon name="chevronRight" />
          </Link>
          {monday !== thisMonday ? (
            <Link href={href({ week: thisMonday })} className="btn btn--secondary btn--sm">
              {t("common.today")}
            </Link>
          ) : null}
        </div>
        {departments.length > 1 ? (
          <DepartmentFilter
            label={t("form.opdracht.department")}
            allLabel={t("planner.home.department.all")}
            applyLabel={t("planner.week.filter.apply")}
            week={monday}
            value={departmentId}
            options={departments.map((d) => ({ value: d.id, label: d.name }))}
          />
        ) : null}
      </div>

      {counts.total > 0 ? (
        <div className="weekstats">
          <StatLine counts={counts} t={t} active={filter} hrefFor={(f) => href({ status: f })} />
          <FillBar shifts={week.shifts} t={t} />
        </div>
      ) : (
        <p className="pl-empty">{t("planner.home.empty")}</p>
      )}

      {filter ? (
        <p className="filternote" role="status">
          {t("planner.week.filter.active", { filter: t(`planner.stat.${filter === "geplaatst" ? "placed" : filter === "aangemeld" ? "signedUp" : filter === "aangeboden" ? "offered" : filter}`) })}{" "}
          <Link href={href({ status: null })}>{t("planner.week.filter.clear")}</Link>
        </p>
      ) : null}

      <div className="board">
        {week.days.map((d) => (
          <DayRow key={d} date={d} shifts={visible.filter((s) => s.date === d)} t={t} locale={locale} today={today} canAdd={canCreate && d >= today && !filter} />
        ))}
      </div>
    </div>
  );
}
