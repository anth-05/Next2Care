import Link from "next/link";
import type { CSSProperties } from "react";
import type { Locale } from "@/lib/constants";
import type { Translator } from "@/i18n";
import type { ShiftDTO, ZzpRef } from "@/server/services";
import { dateChip, daySr, hoursShort, money, plusDays } from "./format";
import { Icon } from "./icons";
import { StatusPill } from "./StatusPill";

/** SR text "maandag 7 december, 07:00 tot 15:00" (B-A11Y-5). */
export function srTimeRange(t: Translator, locale: Locale, s: Pick<ShiftDTO, "date" | "start" | "end" | "overnight">): string {
  return s.overnight
    ? t("a11y.timeRange.overnight", { date: daySr(s.date, locale), start: s.start, nextDate: daySr(plusDays(s.date, 1), locale), end: s.end })
    : t("a11y.timeRange", { date: daySr(s.date, locale), start: s.start, end: s.end });
}

/** Qualification chips for a placed zzp'er: BIG date (only for verpleegkundige) and "Eerder hier gewerkt". */
export function PersonChips({ t, locale, person, fn }: { t: Translator; locale: Locale; person: ZzpRef; fn: ShiftDTO["function"] }) {
  return (
    <span className="chips">
      {fn === "verpleegkundige" && person.bigCheckedAt ? (
        <span className="chip">
          <Icon name="shieldCheck" size={14} />
          {t("planner.badge.big", { date: dateChip(person.bigCheckedAt, locale) })}
        </span>
      ) : null}
      {person.workedHereBefore ? (
        <span className="chip">
          <Icon name="history" size={14} />
          {person.workedHereCount > 1 ? t("planner.badge.workedHereCount", { count: person.workedHereCount }) : t("planner.badge.workedHere")}
        </span>
      ) : null}
    </span>
  );
}

/** One-line plain text of "who is coming" (also used in the strip's aria-label). */
export function whoText(t: Translator, s: ShiftDTO): string {
  if (s.status === "cancelled") return s.cancel ? t("planner.strip.cancelled", { reason: t(`cancel.reason.${s.cancel.reasonCode}`) }) : t("status.geannuleerd");
  if (s.placement) return s.placement.name;
  if (s.status === "offered") return t("planner.strip.offeredTo");
  const pending = s.signups.filter((x) => x.status === "pending").length;
  if (pending) return t("planner.strip.signups", { count: pending });
  return t("planner.strip.nobody");
}

export function stripStyle(s: Pick<ShiftDTO, "displayStatus">): CSSProperties {
  return { "--st": `var(--st-${s.displayStatus})`, "--st-soft": `var(--st-${s.displayStatus}-soft)` } as CSSProperties;
}

/**
 * Planner opdracht strip (ui-spec 3.3, planner order): time › functie + afdeling › fill status (+ urgent) ›
 * who (name + chips, or #aanmeldingen, or "Nog niemand") › rate › action. The whole strip links to the detail.
 */
export function PlannerStrip({ s, t, locale, compact = false }: { s: ShiftDTO; t: Translator; locale: Locale; compact?: boolean }) {
  const fn = t(`function.${s.function}`);
  const status = t(`status.${s.displayStatus}`);
  const who = whoText(t, s);
  const label = t("a11y.strip.planner", { function: fn, department: s.departmentName, timeRange: srTimeRange(t, locale, s), status: s.urgent ? `${status}, ${t("status.urgent")}` : status, who });
  const showUrgent = s.urgent && (s.status === "open" || s.status === "offered");
  const hoursWaiting = s.hours?.status === "submitted";
  return (
    <article className={["strip", compact && "strip--compact", s.status === "cancelled" && "strip--cancelled"].filter(Boolean).join(" ")} style={stripStyle(s)}>
      <div className="strip__time">
        <span className="strip__clock mono">
          {s.start}–{s.end}
          {s.overnight ? (
            <span className="nextday" aria-hidden="true">
              {t("common.nextDay")}
            </span>
          ) : null}
        </span>
        <span className="strip__meta mono">
          {hoursShort(s.workedMinutes, locale)} · {s.breakMin ? t("common.breakMin", { m: s.breakMin }) : t("common.noBreak")}
        </span>
      </div>
      <div className="strip__main">
        <Link href={`/planner/opdrachten/${s.id}`} className="strip__link" aria-label={label}>
          <span className="strip__title">{fn}</span>
        </Link>
        <span className="strip__sub">{s.departmentName}</span>
      </div>
      <div className="strip__status">
        <StatusPill status={s.displayStatus} label={status} />
        {showUrgent ? <StatusPill status="urgent" label={t("status.urgent")} /> : null}
      </div>
      <div className="strip__who">
        {s.placement ? (
          <>
            <span className="strip__name">{s.placement.name}</span>
            <PersonChips t={t} locale={locale} person={s.placement} fn={s.function} />
          </>
        ) : (
          <span className="strip__sub">{who}</span>
        )}
      </div>
      <div className="strip__rate mono">
        {s.placement?.agreedRateCents ?? s.rateCents ? (
          <>
            {money((s.placement?.agreedRateCents ?? s.rateCents)!, locale)}
            <span className="strip__unit">{t("common.perHour")}</span>
          </>
        ) : (
          <span className="strip__sub">{t("common.rateUnknown")}</span>
        )}
      </div>
      <div className="strip__action">
        {hoursWaiting ? (
          <Link href="/planner/uren" className="btn btn--secondary btn--sm strip__btn">
            {t("planner.strip.checkHours")}
          </Link>
        ) : (
          <span className="strip__go" aria-hidden="true">
            <Icon name="chevronRight" size={20} />
          </span>
        )}
      </div>
    </article>
  );
}
