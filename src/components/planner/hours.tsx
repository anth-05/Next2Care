import type { Locale } from "@/lib/constants";
import type { Translator } from "@/i18n";
import type { ShiftDTO } from "@/server/services";
import { hoursLong } from "./format";
import { Icon } from "./icons";

/** Difference in minutes between submitted and planned working time (positive = longer). */
export function hoursDiff(s: ShiftDTO): number {
  return s.hours ? s.hours.workedMinutes - s.workedMinutes : 0;
}

/** Flag at 30 minutes or more difference (planner brief). */
export const DIFF_FLAG_MIN = 30;

/** Planned vs submitted, with the difference in words (never colour alone). */
export function HoursCompare({ s, t, locale }: { s: ShiftDTO; t: Translator; locale: Locale }) {
  if (!s.hours) return null;
  const diff = hoursDiff(s);
  const flagged = Math.abs(diff) >= DIFF_FLAG_MIN;
  const line = (start: string, end: string, breakMin: number, worked: number) =>
    `${start}–${end} · ${breakMin ? t("common.breakMin", { m: breakMin }) : t("common.noBreak")} · ${hoursLong(worked, locale)}`;
  return (
    <div className="hcompare">
      <dl className="hcompare__grid">
        <dt>{t("planner.hours.planned")}</dt>
        <dd className="mono">{line(s.start, s.end, s.breakMin, s.workedMinutes)}</dd>
        <dt>{t("planner.hours.submitted")}</dt>
        <dd className="mono">{line(s.hours.start, s.hours.end, s.hours.breakMin, s.hours.workedMinutes)}</dd>
      </dl>
      <p className={["hcompare__diff", flagged && "hcompare__diff--flag"].filter(Boolean).join(" ")}>
        {flagged ? <Icon name="triangleAlert" size={16} /> : <Icon name="check" size={16} />}
        <span>
          {diff === 0
            ? t("planner.hours.diff.same")
            : diff > 0
              ? t("planner.hours.diff.longer", { m: diff })
              : t("planner.hours.diff.shorter", { m: -diff })}
          {flagged ? <span className="sr-only"> {t("planner.hours.flag")}</span> : null}
        </span>
      </p>
    </div>
  );
}
