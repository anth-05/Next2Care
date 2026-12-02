import Link from "next/link";
import type { Locale } from "@/lib/constants";
import type { Translator } from "@/i18n";
import type { ShiftDTO } from "@/server/services";
import { dayShort, railParts } from "./format";
import { Icon } from "./icons";
import { PlannerStrip, stripStyle } from "./strip";

export type WeekFilter = "geplaatst" | "aangemeld" | "aangeboden" | "open" | "urgent";
export const WEEK_FILTERS: readonly WeekFilter[] = ["geplaatst", "aangemeld", "aangeboden", "open", "urgent"];

export function matchesFilter(s: ShiftDTO, f: WeekFilter | null): boolean {
  if (!f) return true;
  if (s.status === "cancelled") return false;
  if (f === "geplaatst") return s.status === "placed";
  if (f === "aangeboden") return s.status === "offered";
  if (f === "aangemeld") return s.displayStatus === "aangemeld";
  if (f === "open") return s.displayStatus === "open";
  return s.urgent && s.status !== "placed";
}

export interface WeekCounts {
  total: number;
  placed: number;
  signedUp: number;
  offered: number;
  open: number;
  urgent: number;
}

export function countWeek(shifts: ShiftDTO[]): WeekCounts {
  const live = shifts.filter((s) => s.status !== "cancelled");
  return {
    total: live.length,
    placed: live.filter((s) => matchesFilter(s, "geplaatst")).length,
    signedUp: live.filter((s) => matchesFilter(s, "aangemeld")).length,
    offered: live.filter((s) => matchesFilter(s, "aangeboden")).length,
    open: live.filter((s) => matchesFilter(s, "open")).length,
    urgent: live.filter((s) => matchesFilter(s, "urgent")).length,
  };
}

/** Segmented fill bar, one segment per opdracht, coloured by status, with a text equivalent (a11y.fillBar). */
export function FillBar({ shifts, t, small = false }: { shifts: ShiftDTO[]; t: Translator; small?: boolean }) {
  const live = shifts.filter((s) => s.status !== "cancelled");
  if (!live.length) return null;
  const c = countWeek(live);
  return (
    <div className={["fillbar", small && "fillbar--small"].filter(Boolean).join(" ")} role="img" aria-label={t("a11y.fillBar", { placed: c.placed, total: c.total, open: c.total - c.placed })}>
      {live.map((s) => (
        <span key={s.id} className="fillbar__seg" style={stripStyle(s)} />
      ))}
    </div>
  );
}

/** The one stat line (ui-spec 3.4): every number is a filter link. */
export function StatLine({ counts, t, hrefFor, active }: { counts: WeekCounts; t: Translator; hrefFor: (f: WeekFilter | null) => string; active: WeekFilter | null }) {
  const items: { f: WeekFilter | null; n: number; label: string; hide?: boolean }[] = [
    { f: null, n: counts.total, label: t("planner.stat.total", { count: counts.total }) },
    { f: "geplaatst", n: counts.placed, label: t("planner.stat.placed") },
    { f: "aangemeld", n: counts.signedUp, label: t("planner.stat.signedUp") },
    { f: "aangeboden", n: counts.offered, label: t("planner.stat.offered"), hide: counts.offered === 0 },
    { f: "open", n: counts.open, label: t("planner.stat.open") },
    { f: "urgent", n: counts.urgent, label: t("planner.stat.urgent") },
  ];
  return (
    <ul className="statline">
      {items
        .filter((i) => !i.hide)
        .map((i) => (
          <li key={i.f ?? "all"}>
            <Link href={hrefFor(i.f)} className={["statline__item", i.f === "urgent" && i.n > 0 && "statline__item--urgent"].filter(Boolean).join(" ")} aria-current={active === i.f ? "true" : undefined}>
              <span className="statline__n">{i.n}</span>
              <span className="statline__label">
                {i.f === "urgent" && i.n > 0 ? <Icon name="triangleAlert" size={16} /> : null}
                {i.label}
              </span>
            </Link>
          </li>
        ))}
    </ul>
  );
}

/** One ruled line per day: date rail on the left, strips (or a compact "Geen opdrachten" row) on the right. */
export function DayRow({ date, shifts, t, locale, today, canAdd }: { date: string; shifts: ShiftDTO[]; t: Translator; locale: Locale; today: string; canAdd: boolean }) {
  const r = railParts(date, locale);
  const isToday = date === today;
  const past = date < today;
  const c = countWeek(shifts);
  const label = dayShort(date, locale);
  const headingId = `day-${date}`;
  const summary =
    shifts.length > 0
      ? `${t("planner.home.summary", { total: c.total, placed: c.placed, signedUp: c.signedUp, open: c.open + c.offered })}${c.urgent ? `, ${t("planner.home.summary.urgent", { urgent: c.urgent })}` : ""}`
      : null;
  const cancelledOnly = shifts.length > 0 && c.total === 0;
  return (
    <section className={["day", isToday && "day--today", past && "day--past", !shifts.length && "day--empty"].filter(Boolean).join(" ")} aria-labelledby={headingId}>
      <div className="day__rail">
        <h2 id={headingId} className="day__date">
          <span className="sr-only">{label}</span>
          <span aria-hidden="true" className="day__wd">
            {isToday ? t("common.today") : r.weekday}
          </span>
          <span aria-hidden="true" className="day__num">
            {r.day}
          </span>
          <span aria-hidden="true" className="day__month">
            {isToday ? `${r.weekday} ${r.month}` : r.month}
          </span>
        </h2>
        {summary && !cancelledOnly ? <p className="day__summary">{summary}</p> : null}
        {shifts.length > 1 ? <FillBar shifts={shifts} t={t} small /> : null}
      </div>
      <div className="day__body">
        {shifts.length ? (
          <div className="day__strips">
            {shifts.map((s) => (
              <PlannerStrip key={s.id} s={s} t={t} locale={locale} compact={shifts.length > 3} />
            ))}
          </div>
        ) : (
          <div className="day__none">
            <span className="muted">{t("planner.day.empty")}</span>
            {canAdd ? (
              <Link href={`/planner/opdrachten/nieuw?date=${date}`} className="day__add" aria-label={t("planner.day.addFor", { date: label })}>
                <Icon name="plus" size={16} />
                <span>{t("planner.day.add")}</span>
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
