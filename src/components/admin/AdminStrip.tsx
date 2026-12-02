import Link from "next/link";
import type { ReactNode } from "react";
import { translator } from "@/i18n";
import type { Locale } from "@/lib/constants";
import type { ShiftDTO } from "@/server/services";
import { addDays } from "@/server/rules";
import { daySr, dayShort, hoursShort, money } from "./format";
import { Icon } from "./Icon";
import { StatusPill } from "./StatusPill";

const URGENT_SHOWN = new Set(["open", "aangemeld", "aangeboden"]);

/** "38" or "38,50": the threshold in the rate flag ("Onder € 38"). */
export function thresholdLabel(cents: number, l: Locale): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", l === "nl" ? "," : ".");
}

/** SR sentence for a time range (B-A11Y-5): "maandag 7 december, 07:00 tot 15:00". */
export function srTimeRange(s: Pick<ShiftDTO, "date" | "start" | "end" | "overnight">, l: Locale): string {
  const t = translator(l);
  return s.overnight
    ? t("a11y.timeRange.overnight", { date: daySr(s.date, l), start: s.start, end: s.end, nextDate: daySr(addDays(s.date, 1), l) })
    : t("a11y.timeRange", { date: daySr(s.date, l), start: s.start, end: s.end });
}

/** Time block: "07:00–15:00" + "+1" chip (SR text instead) and "7,5 u · 30 min pauze". */
export function TimeBlock({ shift, locale, showDate }: { shift: ShiftDTO; locale: Locale; showDate?: boolean }) {
  const t = translator(locale);
  return (
    <div className="adm-time">
      {showDate ? <span className="adm-time__date mono">{dayShort(shift.date, locale)}</span> : null}
      <span className="adm-time__range mono">
        <span aria-hidden="true">
          {shift.start}–{shift.end}
          {shift.overnight ? <span className="adm-plus1">{t("common.nextDay")}</span> : null}
        </span>
        <span className="sr-only">{srTimeRange(shift, locale)}</span>
      </span>
      <span className="adm-time__meta mono">
        {hoursShort(shift.workedMinutes, locale)} · {shift.breakMin ? t("common.breakMin", { m: shift.breakMin }) : t("common.noBreak")}
      </span>
    </div>
  );
}

/** Who is on it (admin): placed or offered name, sign-up count (link to review), or "Nog niemand". */
function who(shift: ShiftDTO, locale: Locale): { text: string; href?: string } {
  const t = translator(locale);
  if (shift.placement) return { text: shift.placement.name };
  if (shift.offer) return { text: t("admin.strip.offeredTo", { name: shift.offer.name }) };
  const pending = shift.signups.filter((x) => x.status === "pending").length;
  if (pending && shift.status === "open") return { text: t("admin.strip.signups", { count: pending }), href: `/beheer/aanmeldingen#opdracht-${shift.id}` };
  if (shift.status === "cancelled") return { text: t(`cancel.reason.${shift.cancel?.reasonCode ?? "other"}`) };
  return { text: t("planner.strip.nobody") };
}

/**
 * Admin opdracht strip (ui-spec 3.3, admin order): time › instelling · afdeling › functie + status ›
 * who / # sign-ups › rate with "Onder € 38" flag › actions. The title link stretches over the strip.
 */
export function AdminStrip({
  shift,
  locale,
  thresholdCents,
  actions,
  showDate,
  compact,
}: {
  shift: ShiftDTO;
  locale: Locale;
  thresholdCents: number;
  actions?: ReactNode;
  showDate?: boolean;
  compact?: boolean;
}) {
  const t = translator(locale);
  const status = t(`status.${shift.displayStatus}`);
  const w = who(shift, locale);
  const rate = shift.placement?.agreedRateCents ?? shift.offer?.rateCents ?? shift.rateCents;
  const cancelled = shift.displayStatus === "geannuleerd";
  const label = t("a11y.strip.planner", {
    function: t(`function.${shift.function}`),
    department: `${shift.institutionName}, ${shift.departmentName}`,
    timeRange: srTimeRange(shift, locale),
    status: shift.urgent && URGENT_SHOWN.has(shift.displayStatus) ? `${status}, ${t("status.urgent")}` : status,
    who: w.text,
  });
  return (
    <article
      className={["adm-strip", cancelled && "adm-strip--cancelled", compact && "adm-strip--compact"].filter(Boolean).join(" ")}
      style={{ "--st": `var(--st-${shift.displayStatus})` } as React.CSSProperties}
      aria-label={label}
    >
      <TimeBlock shift={shift} locale={locale} showDate={showDate} />
      <div className="adm-strip__main">
        <Link href={`/beheer/opdrachten/${shift.id}`} className="adm-strip__link">
          <span className="adm-strip__title">
            {shift.institutionName} · {shift.departmentName}
          </span>
        </Link>
        <div className="adm-strip__line">
          <span className="adm-strip__fn">{t(`function.${shift.function}`)}</span>
          <StatusPill status={shift.displayStatus} label={status} />
          {shift.urgent && URGENT_SHOWN.has(shift.displayStatus) ? <StatusPill status="urgent" label={t("status.urgent")} /> : null}
        </div>
      </div>
      <div className="adm-strip__who">
        {w.href ? (
          <Link href={w.href} className="adm-strip__above">
            {w.text}
          </Link>
        ) : (
          <span>{w.text}</span>
        )}
      </div>
      <div className="adm-strip__rate">
        <span className="mono">{rate !== null && rate !== undefined ? `${money(rate, locale)} ${t("common.perHour")}` : t("common.rateUnknown")}</span>
        {shift.rateWarning ? (
          <span className="adm-rateflag">
            <Icon name="triangle-alert" size={16} />
            {t("admin.opdrachten.rateFlag", { threshold: thresholdLabel(thresholdCents, locale) })}
          </span>
        ) : null}
      </div>
      {actions ? <div className="adm-strip__actions adm-strip__above">{actions}</div> : null}
    </article>
  );
}

/** Day rail block (ui-spec 3.4): weekday + day number, hairline between days. */
export function DayRail({ date, locale, today, children, summary }: { date: string; locale: Locale; today?: boolean; children: ReactNode; summary?: ReactNode }) {
  const t = translator(locale);
  return (
    <section className={today ? "adm-day adm-day--today" : "adm-day"} aria-labelledby={`day-${date}`}>
      <h3 className="adm-day__rail" id={`day-${date}`}>
        <span className="sr-only">{daySr(date, locale)}</span>
        <span aria-hidden="true" className="adm-day__label">
          <span className="adm-day__wd">{today ? t("common.today") : dayShort(date, locale).split(" ")[0]}</span>
          <span className="adm-day__num">{date.slice(8).replace(/^0/, "")}</span>
          <span className="adm-day__mon">{dayShort(date, locale).split(" ").slice(2).join(" ")}</span>
        </span>
        {summary ? <span className="adm-day__summary">{summary}</span> : null}
      </h3>
      <div className="adm-day__list">{children}</div>
    </section>
  );
}
