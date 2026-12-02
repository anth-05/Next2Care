import Link from "next/link";
import type { CSSProperties } from "react";
import { LiveRefresh } from "@/components/shell";
import { fmtDate, fmtDay, fmtHoursShort, fmtMoney, fmtMonth, fmtRate, fmtTimeRange } from "@/components/zzp/format";
import { HoursAction } from "@/components/zzp/HoursAction";
import { Icon } from "@/components/zzp/icons";
import { rateOf, StatusPill, ZzpStrip } from "@/components/zzp/ZzpStrip";
import { getLocale, getT } from "@/i18n";
import { addMonths, isValidMonth } from "@/server/rules";
import { listMyHours, listMyOpdrachten, type ShiftDTO } from "@/server/services";
import { requireUser } from "@/server/session";
import { hasEnded, loadTerms, today as todayStr } from "../_lib/context";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t("zzp.hours.title")} · ${t("common.appName")}` };
}

/**
 * Hours and payment (ui-spec 4.4): what is still to submit (any month), then per month every placement
 * with hours, amount and state: ingediend, akkoord, teruggestuurd (note → resubmit), gefactureerd,
 * betaald, with the payment term from settings.
 */
export default async function HoursPage({ searchParams }: { searchParams: Promise<{ maand?: string }> }) {
  const actor = await requireUser("zzp");
  const t = await getT();
  const locale = await getLocale();
  const sp = await searchParams;
  const today = todayStr();
  const month = sp.maand && isValidMonth(sp.maand) ? sp.maand : today.slice(0, 7);
  const [{ items, totals }, open, terms] = await Promise.all([listMyHours(actor, { month }), listMyOpdrachten(actor, { scope: "upcoming" }), loadTerms(actor, locale)]);

  const toSubmit = open.filter((s) => s.status === "placed" && s.started && (!s.hours || s.hours.status === "returned"));
  const returned = toSubmit.filter((s) => s.hours?.status === "returned");
  const notYet = toSubmit.filter((s) => !s.hours);
  const rows = items.filter((s) => s.hours);
  const waiting = items.filter((s) => !s.hours && !hasEnded(s));
  const prev = addMonths(`${month}-01`, -1).slice(0, 7);
  const next = addMonths(`${month}-01`, 1).slice(0, 7);
  const monthLabel = fmtMonth(month, locale);

  const stateLine = (s: ShiftDTO) => {
    const h = s.hours!;
    if (h.paidAt) return t("zzp.hours.paidOn", { date: fmtDate(h.paidAt, locale) });
    if (h.invoicedAt) return t("zzp.hours.invoicedOn", { date: fmtDate(h.invoicedAt, locale) });
    if (h.status === "approved" && h.decidedAt) return t("zzp.hours.approvedOn", { date: fmtDate(h.decidedAt, locale) });
    if (h.status === "returned") return t("zzp.hours.returned.title");
    return t("zzp.hours.submittedOn", { date: fmtDate(h.submittedAt, locale) });
  };

  return (
    <div className="zwrap">
      <LiveRefresh />
      <header className="zhead">
        <p className="eyebrow">{t("header.role.zzp")}</p>
        <h1>{t("zzp.hours.title")}</h1>
        <p className="zsection__lead">{t("zzp.hours.lead")}</p>
      </header>

      {returned.length || notYet.length ? (
        <section className="zsection" aria-labelledby="sec-todo">
          <h2 id="sec-todo" className="zsection__title">
            {t("zzp.home.hoursTodo")} <span className="zcount num">{toSubmit.length}</span>
          </h2>
          <div className="zlist">
            {[...returned, ...notYet].map((s) => (
              <ZzpStrip
                key={s.id}
                s={s}
                locale={locale}
                showDate
                href={`/zzp/opdrachten/${s.id}`}
                notes={
                  s.hours?.status === "returned" ? (
                    <div className="zreturn">
                      <p className="zreturn__title">{t("zzp.hours.returned.title")}</p>
                      <p>{s.hours.returnNote}</p>
                    </div>
                  ) : null
                }
                actions={<HoursAction s={s} />}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="zsection" aria-labelledby="sec-month">
        <div className="zmonthbar">
          <Link className="zmonthbar__btn" href={`/zzp/uren?maand=${prev}`} aria-label={t("common.prevMonth")}>
            <Icon name="chevron-left" size={20} />
          </Link>
          <h2 id="sec-month" className="zmonthbar__title" aria-live="polite">
            {monthLabel}
          </h2>
          <Link className="zmonthbar__btn" href={`/zzp/uren?maand=${next}`} aria-label={t("common.nextMonth")}>
            <Icon name="chevron-right" size={20} />
          </Link>
        </div>
        <p className="zterm-line">{t("zzp.hours.paymentTerm", { days: terms.paymentTermDays })}</p>

        {rows.length ? (
          <>
            <ul className="zhours" aria-label={monthLabel}>
              <li className="zhours__head" aria-hidden="true">
                <span>{t("zzp.hours.col.date")}</span>
                <span>{t("zzp.hours.col.institution")}</span>
                <span>{t("zzp.hours.col.hours")}</span>
                <span>{t("zzp.hours.col.amount")}</span>
                <span>{t("zzp.hours.col.status")}</span>
              </li>
              {rows.map((s) => {
                const h = s.hours!;
                const rate = rateOf(s);
                return (
                  <li key={s.id} className="zhours__row" style={{ "--st": `var(--st-${s.displayStatus})` } as CSSProperties}>
                    <span className="zhours__date num">
                      <Link href={`/zzp/opdrachten/${s.id}`}>{fmtDay(s.date, locale)}</Link>
                      <span className="zhours__sub">{fmtTimeRange(h.start, h.end)}</span>
                    </span>
                    <span className="zhours__inst">
                      {s.institutionName}
                      <span className="zhours__sub">
                        {t(`function.${s.function}`)} · {s.departmentName}
                      </span>
                    </span>
                    <span className="zhours__hours num">
                      <span className="zhours__k">{t("zzp.hours.col.hours")} </span>
                      {fmtHoursShort(h.workedMinutes, locale)}
                    </span>
                    <span className="zhours__amount num">
                      <span className="zhours__k">{t("zzp.hours.col.amount")} </span>
                      {rate !== null ? fmtMoney(Math.round((h.workedMinutes * rate) / 60), locale) : t("common.rateUnknown")}
                      {rate !== null ? <span className="zhours__sub">{fmtRate(rate, locale)}</span> : null}
                    </span>
                    <span className="zhours__status">
                      <StatusPill status={s.displayStatus} locale={locale} />
                      <span className="zhours__sub">{stateLine(s)}</span>
                      {h.status === "returned" && h.returnNote ? <span className="zhours__note">{h.returnNote}</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="ztotal num">
              {t("zzp.hours.total", {
                month: monthLabel,
                hours: new Intl.NumberFormat(locale === "en" ? "en-GB" : "nl-NL", { maximumFractionDigits: 2 }).format(totals.workedMinutes / 60),
                amount: fmtMoney(totals.amountCents, locale),
              })}
            </p>
          </>
        ) : (
          <div className="zempty">
            <p>{t("zzp.hours.empty", { month: monthLabel })}</p>
            {waiting.length ? <p className="zempty__sub">{t("zzp.hours.empty.upcoming", { count: waiting.length })}</p> : null}
          </div>
        )}
      </section>
    </div>
  );
}
