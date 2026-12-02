"use client";

import { useId, useState, useTransition } from "react";
import { useToast } from "@/components/ui";
import { setAvailabilityAction } from "@/app/zzp/actions";
import { ErrorLine } from "./ErrorLine";
import { fmtDayLong, fmtMonthShort, fmtWeekdayShort } from "./format";
import { useLocale, useT } from "./i18n";

export interface CalendarDay {
  date: string;
  past: boolean;
  /** An own placement on this day: cannot be marked unavailable (explained, not hidden). */
  placed: boolean;
}

/**
 * 5-week availability calendar (B-DBA-4: optional). Each day is a toggle button (aria-pressed =
 * "niet beschikbaar"), state shown with pattern + label, never colour only. Saves instantly with a toast;
 * the change is optimistic and rolled back with an inline error when the server refuses.
 */
export function AvailabilityCalendar({ weeks, unavailable: initial, today }: { weeks: CalendarDay[][]; unavailable: string[]; today: string }) {
  const t = useT();
  const locale = useLocale();
  const toast = useToast();
  const [unavailable, setUnavailable] = useState(() => new Set(initial));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lockedNote, setLockedNote] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const noteId = useId();

  const toggle = (day: CalendarDay) => {
    setError(null);
    if (day.past) return;
    if (day.placed && !unavailable.has(day.date)) {
      setLockedNote(`${fmtDayLong(day.date, locale)}: ${t("zzp.avail.locked")}`);
      return;
    }
    setLockedNote(null);
    const next = !unavailable.has(day.date);
    const apply = (value: boolean) =>
      setUnavailable((prev) => {
        const s = new Set(prev);
        if (value) s.add(day.date);
        else s.delete(day.date);
        return s;
      });
    apply(next);
    setBusy(day.date);
    startTransition(async () => {
      try {
        const res = await setAvailabilityAction(day.date, next);
        if (!res.ok) {
          apply(!next);
          setError(t(res.messageKey, res.params));
        } else {
          setUnavailable(new Set(res.unavailable));
          toast.show(t("zzp.avail.saved", { date: fmtDayLong(day.date, locale), state: (next ? t("zzp.avail.unavailable") : t("zzp.avail.available")).toLowerCase() }));
        }
      } catch {
        apply(!next);
        setError(t("error.network"));
      } finally {
        setBusy(null);
      }
    });
  };

  const headers = weeks[0] ?? [];
  return (
    <div className="zcal">
      <div className="zcal__legend" aria-hidden="true">
        <span className="zcal__key">
          <span className="zcal__swatch" /> {t("zzp.avail.available")}
        </span>
        <span className="zcal__key">
          <span className="zcal__swatch zcal__swatch--off" /> {t("zzp.avail.unavailable")}
        </span>
        <span className="zcal__key">
          <span className="zcal__swatch zcal__swatch--placed" /> {t("zzp.avail.hasOpdracht")}
        </span>
      </div>
      <div className="zcal__grid" role="group" aria-describedby={lockedNote || error ? noteId : undefined}>
        {headers.map((d) => (
          <span key={`h-${d.date}`} className="zcal__wd" aria-hidden="true">
            {fmtWeekdayShort(d.date, locale)}
          </span>
        ))}
        {weeks.flat().map((day, i) => {
          const off = unavailable.has(day.date);
          const dayNum = Number(day.date.slice(8));
          const showMonth = i === 0 || dayNum === 1;
          const state = off ? t("zzp.avail.unavailable") : t("zzp.avail.available");
          const cls = ["zcal__day", off && "is-off", day.placed && "is-placed", day.past && "is-past", day.date === today && "is-today", busy === day.date && "is-busy"]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={day.date}
              type="button"
              className={cls}
              aria-pressed={off}
              disabled={day.past}
              aria-disabled={day.placed && !off ? true : undefined}
              aria-label={`${t("zzp.avail.toggleLabel", { date: fmtDayLong(day.date, locale), state })}${day.placed ? ` ${t("zzp.avail.hasOpdracht")}.` : ""}`}
              onClick={() => toggle(day)}
            >
              <span className="zcal__num num">{dayNum}</span>
              {showMonth ? <span className="zcal__mon">{fmtMonthShort(day.date, locale)}</span> : null}
              <span className="zcal__state">{day.placed ? t("zzp.avail.hasOpdracht") : off ? t("zzp.avail.short.off") : ""}</span>
            </button>
          );
        })}
      </div>
      <div id={noteId} aria-live="polite">
        {lockedNote ? <p className="zcal__locked">{lockedNote}</p> : null}
        <ErrorLine message={error} />
      </div>
    </div>
  );
}
