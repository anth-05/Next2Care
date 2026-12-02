/**
 * The must-show facts of one opdracht as a definition list (rate › date + time › functie › place ›
 * address + Route › arrival). Used in the offer sheet, the cancel dialog and the detail page.
 */
import type { Locale } from "@/lib/constants";
import { translate } from "@/i18n/messages";
import type { ShiftDTO } from "@/server/services/shiftView";
import { fmtDay, fmtHoursShort, fmtRate, fmtTimeRange, srTimeRange } from "./format";
import { Icon } from "./icons";
import { RouteLink, rateOf } from "./ZzpStrip";

export function ShiftFacts({ s, locale, compact, showArrival = true }: { s: ShiftDTO; locale: Locale; compact?: boolean; showArrival?: boolean }) {
  const t = (k: string, p?: Record<string, string | number>) => translate(locale, k, p);
  const address = s.departmentInfo?.address || s.address || "";
  const info = s.departmentInfo;
  return (
    <dl className={compact ? "zfacts zfacts--compact" : "zfacts"}>
      <div>
        <dt>{t("zzp.facts.rate")}</dt>
        <dd className="num zfacts__rate">{fmtRate(rateOf(s), locale)}</dd>
      </div>
      <div>
        <dt>{t("zzp.facts.when")}</dt>
        <dd>
          <span className="num" aria-hidden="true">
            {fmtDay(s.date, locale)} · {fmtTimeRange(s.start, s.end)}
            {s.overnight ? ` (${t("common.nextDay")})` : ""}
          </span>
          <span className="sr-only">{srTimeRange(s.date, s.start, s.end, s.overnight, locale)}</span>
          <span className="zfacts__sub num">
            {fmtHoursShort(s.workedMinutes, locale)} · {s.breakMin ? t("common.breakMin", { m: s.breakMin }) : t("common.noBreak")}
          </span>
        </dd>
      </div>
      <div>
        <dt>{t("zzp.facts.function")}</dt>
        <dd>{t(`function.${s.function}`)}</dd>
      </div>
      <div>
        <dt>{t("zzp.facts.place")}</dt>
        <dd>
          {s.institutionName} · {s.departmentName}
          {address ? (
            <span className="zfacts__sub zfacts__address">
              {address} <RouteLink address={address} locale={locale} />
            </span>
          ) : null}
        </dd>
      </div>
      {showArrival && info && (info.arrivalInfo || info.contactName || s.notes) ? (
        <div>
          <dt>{t("zzp.home.arrival")}</dt>
          <dd>
            {info.arrivalInfo ? <span className="zfacts__line">{info.arrivalInfo}</span> : null}
            {s.notes ? <span className="zfacts__line">{s.notes}</span> : null}
            {info.contactName ? (
              <span className="zfacts__line">
                {info.contactPhone ? (
                  <>
                    {t("zzp.facts.contact", { name: info.contactName })}
                    {", "}
                    <a className="ztel" href={`tel:${info.contactPhone.replace(/[^\d+]/g, "")}`}>
                      <Icon name="phone" size={16} />
                      {info.contactPhone}
                    </a>
                  </>
                ) : (
                  t("zzp.facts.contact", { name: info.contactName })
                )}
              </span>
            ) : null}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
