import Link from "next/link";
import { AdminStrip, DayRail } from "@/components/admin/AdminStrip";
import { dayShort, isoWeek, rangeLabel } from "@/components/admin/format";
import { Icon } from "@/components/admin/Icon";
import { PageHead } from "@/components/admin/PageHead";
import { PeriodBar, href } from "@/components/admin/WeekBar";
import { LiveRefresh } from "@/components/shell";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { FUNCTIONS, type CareFunction } from "@/lib/constants";
import { listInstitutions, listShiftsAdmin, type ShiftDTO } from "@/server/services";
import { now } from "@/server/clock";
import { getConfig } from "@/server/config";
import { addDays, todayInAmsterdam, weekDates } from "@/server/rules";
import { requireUser } from "@/server/session";
import { adminTitle, isDate, isId, sp } from "../_lib/meta";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.opdrachten.title");

const STATUS_FILTERS = ["open", "aangemeld", "offered", "placed", "urenIngediend", "cancelled"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

/** /beheer/opdrachten: week view of all opdrachten, filters (instelling, status, functie, urgent). */
export default async function AdminOpdrachtenPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const today = todayInAmsterdam(now());
  const days = weekDates(isDate(sp(params, "week")) ? sp(params, "week")! : today);
  const inst = isId(sp(params, "inst")) ? sp(params, "inst") : undefined;
  const statusRaw = sp(params, "status");
  const status = (STATUS_FILTERS as readonly string[]).includes(statusRaw ?? "") ? (statusRaw as StatusFilter) : undefined;
  const fnRaw = sp(params, "fn");
  const fn = (FUNCTIONS as readonly string[]).includes(fnRaw ?? "") ? (fnRaw as CareFunction) : undefined;
  const urgent = sp(params, "urgent") === "1";
  const threshold = getConfig().presumptionRateThresholdCents;

  const [institutions, list] = await Promise.all([
    listInstitutions(actor),
    listShiftsAdmin(actor, {
      from: days[0],
      to: days[6],
      institutionId: inst,
      function: fn,
      status: status === "aangemeld" ? "open" : status === "urenIngediend" ? "placed" : status,
      displayStatus: status === "aangemeld" || status === "urenIngediend" ? status : undefined,
      pageSize: 200,
    }),
  ]);
  const items = list.items.filter((s) => !urgent || (s.urgent && ["open", "aangemeld", "aangeboden"].includes(s.displayStatus)));
  const byDay = new Map<string, ShiftDTO[]>(days.map((d) => [d, []]));
  for (const s of items) byDay.get(s.date)?.push(s);

  const filters = { inst, status, fn, urgent: urgent ? "1" : undefined };
  const filtered = Boolean(inst || status || fn || urgent);
  const weekLabel = t("planner.home.weekRange", { n: isoWeek(days[0]), range: rangeLabel(days[0], days[6], locale) });

  const filterForm = (
    <form method="get" action="/beheer/opdrachten" className="adm-filters">
      <input type="hidden" name="week" value={days[0]} />
      <div className="field">
        <label className="field__label" htmlFor="f-inst">
          {t("form.opdracht.institution")}
        </label>
        <select id="f-inst" name="inst" className="select" defaultValue={inst ?? ""}>
          <option value="">{t("zzp.open.filter.institution.all")}</option>
          {institutions.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="f-status">
          {t("admin.opdrachten.filter.status")}
        </label>
        <select id="f-status" name="status" className="select" defaultValue={status ?? ""}>
          <option value="">{t("admin.opdrachten.filter.all")}</option>
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {t(`admin.opdrachten.filter.status.${s}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="f-fn">
          {t("form.opdracht.function")}
        </label>
        <select id="f-fn" name="fn" className="select" defaultValue={fn ?? ""}>
          <option value="">{t("admin.opdrachten.filter.all")}</option>
          {FUNCTIONS.map((f) => (
            <option key={f} value={f}>
              {t(`function.${f}`)}
            </option>
          ))}
        </select>
      </div>
      <label className="check adm-filters__check" htmlFor="f-urgent">
        <input type="checkbox" id="f-urgent" name="urgent" value="1" defaultChecked={urgent} />
        <span>{t("zzp.open.filter.urgentOnly")}</span>
      </label>
      <div className="adm-filters__buttons">
        <button type="submit" className="btn btn--secondary">
          {t("admin.filter.apply")}
        </button>
        {filtered ? (
          <Link href={href("/beheer/opdrachten", { week: days[0] })} className="btn btn--ghost">
            {t("zzp.open.filter.clear")}
          </Link>
        ) : null}
      </div>
    </form>
  );

  return (
    <div className="adm-page">
      <LiveRefresh />
      <PageHead
        title={t("admin.opdrachten.title")}
        lead={t("admin.opdrachten.lead")}
        actions={
          <Link href={href("/beheer/opdrachten/nieuw", { inst })} className="btn btn--primary">
            <Icon name="plus" size={20} />
            {t("admin.opdrachten.new")}
          </Link>
        }
      />

      <details className="adm-filter-sheet" open={filtered || undefined}>
        <summary className="adm-filter-sheet__summary">
          <Icon name="filter" size={20} />
          {t("zzp.open.filter.title")}
          {filtered ? <span className="adm-filter-sheet__on">{t("admin.filter.active")}</span> : null}
        </summary>
        {filterForm}
      </details>

      <PeriodBar
        locale={locale}
        label={weekLabel}
        prevHref={href("/beheer/opdrachten", { ...filters, week: addDays(days[0], -7) })}
        nextHref={href("/beheer/opdrachten", { ...filters, week: addDays(days[0], 7) })}
        todayHref={href("/beheer/opdrachten", filters)}
        prevLabel={t("common.prevWeek")}
        nextLabel={t("common.nextWeek")}
      />

      <p className="adm-count" aria-live="polite">
        {t("admin.opdrachten.count", { count: items.length })}
      </p>

      {items.length === 0 && filtered ? <EmptyState title={t("zzp.open.emptyFiltered")} action={<Link href={href("/beheer/opdrachten", { week: days[0] })}>{t("zzp.open.filter.clear")}</Link>} /> : null}
      {items.length === 0 && !filtered ? <EmptyState title={t("admin.opdrachten.empty")} action={<Link href="/beheer/opdrachten/nieuw">{t("admin.opdrachten.new")}</Link>} /> : null}

      <div className="adm-week">
        {days.map((d) => {
          const list = byDay.get(d) ?? [];
          if (!list.length) {
            return (
              <DayRail key={d} date={d} locale={locale} today={d === today}>
                <div className="adm-day__empty">
                  <span className="muted">{t("planner.day.empty")}</span>
                  {d >= today ? (
                    <Link href={href("/beheer/opdrachten/nieuw", { date: d, inst })} className="adm-day__add" aria-label={t("planner.day.addFor", { date: dayShort(d, locale) })}>
                      {t("planner.day.add")}
                    </Link>
                  ) : null}
                </div>
              </DayRail>
            );
          }
          return (
            <DayRail key={d} date={d} locale={locale} today={d === today} summary={t("admin.strip.dayCount", { count: list.length })}>
              {list.map((s) => (
                <AdminStrip key={s.id} shift={s} locale={locale} thresholdCents={threshold} actions={<StripAction shift={s} t={t} />} />
              ))}
            </DayRail>
          );
        })}
      </div>
    </div>
  );
}

function StripAction({ shift, t }: { shift: ShiftDTO; t: (k: string) => string }) {
  const pending = shift.signups.some((x) => x.status === "pending");
  if (shift.status === "open" && pending) {
    return (
      <Link href={`/beheer/aanmeldingen#opdracht-${shift.id}`} className="btn btn--secondary btn--sm">
        {t("admin.opdrachten.viewSignups")}
      </Link>
    );
  }
  if (shift.status === "open" && !shift.started) {
    return (
      <Link href={`/beheer/opdrachten/${shift.id}#aanbieden`} className="btn btn--secondary btn--sm">
        {t("admin.opdrachten.offerEllipsis")}
      </Link>
    );
  }
  return (
    <Link href={`/beheer/opdrachten/${shift.id}`} className="btn btn--ghost btn--sm">
      {t("common.view")}
    </Link>
  );
}
