"use client";

import { useId, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { submitHoursAction } from "@/app/zzp/actions";
import { timeProblem, workedMinutes } from "@/server/rules";
import type { ShiftDTO } from "@/server/services/shiftView";
import { ErrorLine } from "./ErrorLine";
import { fmtDay, fmtHoursLong, fmtMoney, fmtRate, fmtTimeRange } from "./format";
import { useLocale, useT } from "./i18n";
import { useRunner } from "./useRunner";
import { rateOf } from "./ZzpStrip";

const BREAKS = [0, 15, 30, 45, 60, 90];

/** Map the shared time rules to the hours-form copy and the field that is wrong. */
function problemFor(start: string, end: string, breakMin: number): { field: "start" | "end" | "breakMin"; key: string } | null {
  const p = timeProblem(start, end, breakMin);
  if (!p) return null;
  switch (p.key) {
    case "errors.time.missing":
      return { field: start ? "end" : "start", key: "errors.time.missing" };
    case "errors.time.invalid":
      return { field: "end", key: "errors.time.invalid" };
    case "form.opdracht.error.same":
      return { field: "end", key: "form.hours.error.same" };
    case "form.opdracht.error.tooLong":
      return { field: "end", key: "form.hours.error.tooLong" };
    case "errors.time.breakInvalid":
      return { field: "breakMin", key: "errors.time.breakInvalid" };
    case "form.opdracht.error.break":
      return { field: "breakMin", key: "form.hours.error.break" };
  }
}

/**
 * "Uren indienen" / "Uren aanpassen" (B-DBA-8): sheet on phone, dialog on desktop. Prefilled with the
 * planned (or earlier submitted) times; a live line shows worked time and amount; every time error is
 * inline under its field (aria-describedby) before anything is sent.
 */
export function HoursAction({ s, variant = "primary" }: { s: ShiftDTO; variant?: "primary" | "secondary" }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const base = s.hours ?? s;
  const [start, setStart] = useState(base.start);
  const [end, setEnd] = useState(base.end);
  const [breakMin, setBreakMin] = useState(base.breakMin);
  const [touched, setTouched] = useState(false);
  const { run, submit, pending, message, fieldError, clear } = useRunner();
  const id = useId();
  const returned = s.hours?.status === "returned";
  const rate = rateOf(s);

  const problem = problemFor(start, end, breakMin);
  const localError = (field: "start" | "end" | "breakMin") => (touched && problem?.field === field ? t(problem.key) : null);
  const errFor = (field: "start" | "end" | "breakMin") => localError(field) ?? fieldError(field);
  const worked = problem ? null : workedMinutes(start, end, breakMin);
  const breaks = BREAKS.includes(breakMin) ? BREAKS : [...BREAKS, breakMin].sort((a, b) => a - b);

  const openDialog = () => {
    setStart(base.start);
    setEnd(base.end);
    setBreakMin(base.breakMin);
    setTouched(false);
    clear();
    setOpen(true);
  };
  const describe = (field: "start" | "end" | "breakMin") => (errFor(field) ? `${id}-${field}-err` : undefined);
  const label = returned ? t("zzp.hours.returned.action") : t("form.hours.title");

  return (
    <>
      <Button variant={variant} onClick={openDialog} aria-haspopup="dialog">
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("form.hours.title")}>
        {returned && s.hours?.returnNote ? (
          <div className="zreturn">
            <p className="zreturn__title">{t("form.hours.returnNote")}</p>
            <p>{s.hours.returnNote}</p>
          </div>
        ) : null}
        <p className="zhours-context">
          <strong>{t(`function.${s.function}`)}</strong> · {s.institutionName} · {s.departmentName}
          <br />
          <span className="num">
            {fmtDay(s.date, locale)} · {fmtTimeRange(s.start, s.end)}
          </span>
        </p>
        <form
          noValidate
          className="zhours-form"
          onSubmit={(e) => {
            setTouched(true);
            if (problem) {
              e.preventDefault();
              document.getElementById(`${id}-${problem.field === "breakMin" ? "break" : problem.field}`)?.focus();
              return;
            }
            submit(async (fd) => {
              const res = await run(() => submitHoursAction(s.id, fd), { success: t("toast.hoursSubmitted") });
              if (res?.ok) setOpen(false);
            })(e);
          }}
        >
          <div className="zhours-grid">
            <div className="field">
              <label className="field__label" htmlFor={`${id}-start`}>
                {t("form.hours.start")}
              </label>
              <input
                id={`${id}-start`}
                name="start"
                type="time"
                step={300}
                className="input num"
                value={start}
                required
                onChange={(e) => setStart(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-invalid={errFor("start") ? true : undefined}
                aria-describedby={describe("start")}
              />
              <ErrorLine message={errFor("start")} id={`${id}-start-err`} />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`${id}-end`}>
                {t("form.hours.end")}
              </label>
              <input
                id={`${id}-end`}
                name="end"
                type="time"
                step={300}
                className="input num"
                value={end}
                required
                onChange={(e) => setEnd(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-invalid={errFor("end") ? true : undefined}
                aria-describedby={describe("end")}
              />
              <ErrorLine message={errFor("end")} id={`${id}-end-err`} />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`${id}-break`}>
                {t("form.hours.break")}
              </label>
              <select
                id={`${id}-break`}
                name="breakMin"
                className="select num"
                value={breakMin}
                onChange={(e) => {
                  setBreakMin(Number(e.target.value));
                  setTouched(true);
                }}
                aria-invalid={errFor("breakMin") ? true : undefined}
                aria-describedby={describe("breakMin")}
              >
                {breaks.map((b) => (
                  <option key={b} value={b}>
                    {b === 0 ? t("form.opdracht.break.none") : `${b} min`}
                  </option>
                ))}
              </select>
              <ErrorLine message={errFor("breakMin")} id={`${id}-breakMin-err`} />
            </div>
          </div>
          <p className="zhours-line num" aria-live="polite">
            {worked !== null
              ? rate !== null
                ? t("form.hours.line", { worked: fmtHoursLong(worked, locale), amount: fmtMoney(Math.round((worked * rate) / 60), locale), rate: fmtRate(rate, locale) })
                : fmtHoursLong(worked, locale)
              : " "}
          </p>
          <p className="field__hint">{t("form.hours.intro")}</p>
          {!fieldError("start") && !fieldError("end") && !fieldError("breakMin") ? <ErrorLine message={message} /> : null}
          <div className="zdialog__actions">
            <Button type="submit" block pending={pending} pendingLabel={t("common.saving")}>
              {returned ? t("form.hours.resubmit") : t("form.hours.submit")}
            </Button>
            <Button block variant="ghost" onClick={() => setOpen(false)}>
              {t("common.back")}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
