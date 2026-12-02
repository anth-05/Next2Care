/**
 * The zzp opdracht strip (ui-spec 3.3, "overdrachtsbord"): 4px status edge, rate first, then time,
 * functie, instelling · afdeling, address + Route, status, one line of cancellation terms, action.
 * Plain component (no hooks): renders on the server and inside client components.
 */
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Locale } from "@/lib/constants";
import { translate } from "@/i18n/messages";
import type { ShiftDTO } from "@/server/services/shiftView";
import { fmtDay, fmtHoursShort, fmtRate, fmtTimeRange, routeUrl, srRate, srTimeRange } from "./format";
import { Icon, STATUS_ICON } from "./icons";

export type HeadingLevel = 2 | 3 | 4;

/** Rate the zzp'er works for: agreed (placement) › offered › opdracht rate. */
export function rateOf(s: ShiftDTO): number | null {
  return s.placement?.agreedRateCents ?? s.offer?.rateCents ?? s.rateCents ?? null;
}

export function StatusPill({ status, locale }: { status: ShiftDTO["displayStatus"] | "urgent"; locale: Locale }) {
  const style = { "--st": `var(--st-${status})`, "--st-soft": `var(--st-${status}-soft)` } as CSSProperties;
  return (
    <span className="pill zpill" style={style}>
      <Icon name={STATUS_ICON[status]} size={16} />
      {translate(locale, `status.${status}`)}
    </span>
  );
}

/** "Route" link: opens the visitor's own maps app in a new tab (D7, no embedded map, no geocoding). */
export function RouteLink({ address, locale }: { address: string; locale: Locale }) {
  return (
    <a className="zroute" href={routeUrl(address)} target="_blank" rel="noopener noreferrer">
      <Icon name="map-pin" size={16} />
      {translate(locale, "common.route")}
      <span className="sr-only"> {translate(locale, "a11y.externalLink")}</span>
    </a>
  );
}

export function TimeBlock({ s, locale, big }: { s: Pick<ShiftDTO, "start" | "end" | "breakMin" | "overnight" | "workedMinutes">; locale: Locale; big?: boolean }) {
  return (
    <div className={big ? "ztime ztime--big" : "ztime"}>
      <span className="ztime__range">
        {fmtTimeRange(s.start, s.end)}
        {s.overnight ? (
          <span className="zchip-next" aria-hidden="true">
            {translate(locale, "common.nextDay")}
          </span>
        ) : null}
      </span>
      <span className="ztime__meta">
        {fmtHoursShort(s.workedMinutes, locale)} · {s.breakMin ? translate(locale, "common.breakMin", { m: s.breakMin }) : translate(locale, "common.noBreak")}
      </span>
    </div>
  );
}

export interface ZzpStripProps {
  s: ShiftDTO;
  locale: Locale;
  /** Hours of free cancellation (settings.freeCancelHours) for the one-line terms. */
  freeCancelHours?: number;
  /** Show the one-line cancellation terms (open, offered, placed before start). */
  showTerms?: boolean;
  /** Show the date in the strip (lists that are not grouped per day). */
  showDate?: boolean;
  /** Muted look (blocked or cancelled), never colour only: the reason text says why. */
  muted?: boolean;
  /** Bigger time block for the "Eerstvolgende opdracht" strip. */
  big?: boolean;
  headingLevel?: HeadingLevel;
  /** Extra lines under the status (offer expiry, blocked reason, cancel reason, hours note). */
  notes?: ReactNode;
  /** Arrival block (address details, contact) for placed/offered strips. */
  arrival?: ReactNode;
  /** Action buttons (client components). */
  actions?: ReactNode;
  /** Link the functie title to the detail page. */
  href?: string;
}

export function ZzpStrip({ s, locale, freeCancelHours, showTerms, showDate, muted, big, headingLevel = 3, notes, arrival, actions, href }: ZzpStripProps) {
  const t = (k: string, p?: Record<string, string | number>) => translate(locale, k, p);
  const status = s.displayStatus;
  const rate = rateOf(s);
  const address = s.departmentInfo?.address || s.address || "";
  const H = `h${headingLevel}` as "h2" | "h3" | "h4";
  const cancelled = status === "geannuleerd";
  const showUrgent = s.urgent && (status === "open" || status === "aangemeld" || status === "aangeboden");
  const label = t("a11y.strip.zzp", {
    function: t(`function.${s.function}`),
    institution: s.institutionName,
    department: s.departmentName,
    timeRange: srTimeRange(s.date, s.start, s.end, s.overnight, locale),
    rate: srRate(rate, locale),
    status: t(`status.${status}`) + (showUrgent ? `, ${t("status.urgent")}` : ""),
  });
  const style = { "--st": `var(--st-${status})` } as CSSProperties;
  const cls = ["zstrip", big && "zstrip--big", muted && "zstrip--muted", cancelled && "zstrip--cancelled", showUrgent && "zstrip--urgent"].filter(Boolean).join(" ");

  return (
    <article className={cls} style={style} aria-label={label} data-status={status}>
      <div className="zstrip__rate num">{fmtRate(rate, locale)}</div>
      <div className="zstrip__when">
        {showDate ? <p className="zstrip__date num">{fmtDay(s.date, locale)}</p> : null}
        <TimeBlock s={s} locale={locale} big={big} />
      </div>
      <div className="zstrip__main">
        <H className="zstrip__title">
          {href ? (
            <Link href={href} className="zstrip__link">
              {t(`function.${s.function}`)}
            </Link>
          ) : (
            t(`function.${s.function}`)
          )}
        </H>
        <p className="zstrip__place">
          {s.institutionName} · {s.departmentName}
        </p>
        {address ? (
          <p className="zstrip__address">
            <span>{address}</span>
            {!cancelled ? <RouteLink address={address} locale={locale} /> : null}
          </p>
        ) : null}
        <div className="zstrip__status">
          <StatusPill status={status} locale={locale} />
          {showUrgent ? <StatusPill status="urgent" locale={locale} /> : null}
        </div>
        {notes ? <div className="zstrip__notes">{notes}</div> : null}
        {arrival}
        {showTerms && freeCancelHours !== undefined && !cancelled ? (
          <p className="zstrip__terms">
            {t("zzp.strip.cancelTerms", { hours: freeCancelHours })} ·{" "}
            <Link href="/voorwaarden#annuleren">{t("zzp.strip.termsLink")}</Link>
          </p>
        ) : null}
      </div>
      {actions ? <div className="zstrip__actions">{actions}</div> : null}
    </article>
  );
}

/** Day rail + strips for one day (ui-spec 3.4 rules, zzp variant). */
export function DayGroup({ date, today, locale, children, summary }: { date: string; today: string; locale: Locale; children: ReactNode; summary?: string }) {
  const d = fmtDay(date, locale).split(" ");
  const isToday = date === today;
  const tomorrow = (() => {
    const x = new Date(`${today}T12:00:00Z`);
    x.setUTCDate(x.getUTCDate() + 1);
    return x.toISOString().slice(0, 10);
  })();
  const rel = isToday ? translate(locale, "common.today") : date === tomorrow ? translate(locale, "common.tomorrow") : null;
  return (
    <section className={isToday ? "zday zday--today" : "zday"} aria-label={`${rel ? `${rel}, ` : ""}${fmtDay(date, locale)}`}>
      <div className="zday__rail" aria-hidden="true">
        <span className="zday__wd">{d[0]}</span>
        <span className="zday__num num">{d[1]}</span>
        <span className="zday__mon">{d[2]}</span>
        {rel ? <span className="zday__rel">{rel}</span> : null}
        {summary ? <span className="zday__sum">{summary}</span> : null}
      </div>
      <div className="zday__list">{children}</div>
    </section>
  );
}

/** Group items by date (input already sorted), keeping order. */
export function groupByDate<T extends { date: string }>(items: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const list = map.get(it.date) ?? [];
    list.push(it);
    map.set(it.date, list);
  }
  return [...map.entries()];
}

export { Icon };
