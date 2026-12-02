"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { createOpdrachtAction, updateOpdrachtAction } from "@/app/planner/actions";
import { Field, FormErrorSummary, Select, SubmitButton, TextArea, useToast } from "@/components/ui";
import { translator } from "@/i18n/messages";
import { FUNCTIONS, type CareFunction, type Locale } from "@/lib/constants";
import type { ActionError } from "@/server/errors";
import { dayShort, euroToCents, hoursLong, hoursShort, money, plusDays, toMinutes } from "./format";
import { Icon } from "./icons";

export interface FormDepartment {
  id: string;
  name: string;
  address: string;
  arrivalInfo: string;
  contactName: string;
  contactPhone: string;
}

export interface OpdrachtValues {
  departmentId: string;
  function: CareFunction | "";
  date: string;
  start: string;
  end: string;
  breakMin: string;
  rate: string;
  urgent: boolean;
  notes: string;
  count: string;
}

const FIELD_ID: Record<string, string> = {
  departmentId: "f-dept",
  function: "f-fn",
  date: "f-date",
  start: "f-start",
  end: "f-end",
  breakMin: "f-break",
  rateCents: "f-rate",
  notes: "f-notes",
  count: "f-count",
};

/** Make generic validation keys specific to this form (copy: form.opdracht.error.*). */
function fieldMessage(field: string, key: string): string {
  if (field === "departmentId" && key.startsWith("errors.field")) return "form.opdracht.error.department";
  if (field === "function" && key.startsWith("errors.field")) return "form.opdracht.error.function";
  if (field === "date" && key.startsWith("errors.field")) return "form.opdracht.error.date";
  if (field === "rateCents" && (key === "errors.field.invalid" || key === "errors.field.integer" || key === "errors.field.max" || key === "errors.field.min")) return "form.opdracht.error.rate";
  return key;
}

type Duration = { ok: true; minutes: number; worked: number; overnight: boolean } | { ok: false; key: string } | null;

function duration(start: string, end: string, breakMin: number): Duration {
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s === null || e === null) return null;
  if (s === e) return { ok: false, key: "form.opdracht.error.same" };
  const minutes = e > s ? e - s : e + 1440 - s;
  if (minutes > 720) return { ok: false, key: "form.opdracht.error.tooLong" };
  if (breakMin >= minutes) return { ok: false, key: "form.opdracht.error.break" };
  return { ok: true, minutes, worked: minutes - breakMin, overnight: e < s };
}

/**
 * Opdracht form (ui-spec 3.6): new and edit. Live duration line, inline errors linked via aria-describedby,
 * error summary that takes focus, neutral rate note at or below the threshold (D7), "Nog een opdracht".
 */
export function OpdrachtForm({
  mode,
  locale,
  shiftId,
  departments,
  initial,
  functionLocked,
  thresholdCents,
  today,
  institutionName,
}: {
  mode: "new" | "edit";
  locale: Locale;
  shiftId?: string;
  departments: FormDepartment[];
  initial: OpdrachtValues;
  functionLocked: boolean;
  thresholdCents: number;
  today: string;
  institutionName: string;
}) {
  const t = useMemo(() => translator(locale), [locale]);
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState<OpdrachtValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [posted, setPosted] = useState<{ date: string; count: number; firstId: string; rateNote: boolean } | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof OpdrachtValues>(k: K, value: OpdrachtValues[K]) => {
    setV((cur) => ({ ...cur, [k]: value }));
    if (posted) setPosted(null);
  };
  const dept = departments.find((d) => d.id === v.departmentId) ?? null;
  const breakMin = Number(v.breakMin || 0);
  const dur = duration(v.start, v.end, breakMin);
  const cents = euroToCents(v.rate);
  const rateLow = typeof cents === "number" && !Number.isNaN(cents) && cents <= thresholdCents;
  const err = (field: string) => (errors[field] ? t(errors[field]) : null);

  function clientCheck(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!v.departmentId) e.departmentId = "form.opdracht.error.department";
    if (!v.function) e.function = "form.opdracht.error.function";
    if (!v.date) e.date = "form.opdracht.error.date";
    else if (mode === "new" && v.date < today) e.date = "form.opdracht.error.past";
    if (!v.start || !v.end) e[!v.start ? "start" : "end"] = "errors.time.missing";
    else if (dur && !dur.ok) e[dur.key === "form.opdracht.error.break" ? "breakMin" : "end"] = dur.key;
    if (cents !== null && Number.isNaN(cents)) e.rateCents = "form.opdracht.error.rate";
    return e;
  }

  function showErrors(e: Record<string, string>, general: string | null) {
    setErrors(e);
    setFormError(general);
    requestAnimationFrame(() => summaryRef.current?.querySelector<HTMLElement>("[role=alert]")?.focus());
  }

  async function submit(fd: FormData) {
    const pre = clientCheck();
    if (Object.keys(pre).length) return showErrors(pre, null);
    const res = mode === "edit" && shiftId ? await updateOpdrachtAction(shiftId, fd) : await createOpdrachtAction(fd);
    if (!res.ok) {
      const r = res as ActionError;
      const fields: Record<string, string> = {};
      for (const [k, key] of Object.entries(r.fields ?? {})) fields[FIELD_ID[k] ? k : "_"] = fieldMessage(k, key);
      const general = fields._ ?? (Object.keys(fields).length ? null : r.messageKey);
      delete fields._;
      return showErrors(fields, general ? t(general, r.params) : null);
    }
    setErrors({});
    setFormError(null);
    if ("date" in res) {
      toast.show(t("toast.opdrachtPosted", { date: dayShort(res.date, locale) }));
      setPosted({ date: res.date, count: res.count, firstId: res.firstId, rateNote: res.rateNote });
      router.refresh();
    } else {
      toast.show(t("toast.opdrachtSaved"));
      router.push(`/planner/opdrachten/${res.id}`);
      router.refresh();
    }
  }

  function another() {
    setPosted(null);
    setV((cur) => ({ ...cur, date: "" }));
    requestAnimationFrame(() => document.getElementById("f-date")?.focus());
  }

  const summaryItems = Object.entries(errors).map(([k, key]) => ({ fieldId: FIELD_ID[k] ?? "f-dept", message: t(key) }));
  const durationText = (() => {
    if (!dur) return t("planner.form.duration.empty");
    if (!dur.ok) return t(dur.key);
    if (dur.overnight) {
      return t("form.opdracht.duration.overnight", {
        start: v.start,
        end: v.end,
        nextDate: v.date ? dayShort(plusDays(v.date, 1), locale) : t("planner.form.nextDay"),
        worked: hoursLong(dur.worked, locale),
      });
    }
    if (!breakMin) return t("planner.form.duration.noBreak", { start: v.start, end: v.end, worked: hoursLong(dur.worked, locale) });
    return t("form.opdracht.duration", { start: v.start, end: v.end, worked: hoursLong(dur.worked, locale), total: hoursLong(dur.minutes, locale), break: `${breakMin} min` });
  })();

  return (
    <div className="pl-formgrid">
      <form action={submit} className="pl-form" noValidate>
        <div ref={summaryRef}>
          {summaryItems.length ? <FormErrorSummary title={t("planner.form.errorSummary")} errors={summaryItems} /> : null}
          {formError ? (
            <div className="form-summary" role="alert" tabIndex={-1}>
              {formError}
            </div>
          ) : null}
        </div>

        {posted ? (
          <div className="alert alert--info pl-posted" role="status">
            <p>
              <strong>{t("planner.form.posted", { count: posted.count, date: dayShort(posted.date, locale) })}</strong>
            </p>
            {posted.rateNote ? <p>{t("form.opdracht.rateNote")}</p> : null}
            <div className="row-actions">
              <button type="button" className="btn btn--primary" onClick={another}>
                {t("form.opdracht.another")}
              </button>
              <Link href={`/planner/opdrachten/${posted.firstId}`} className="btn btn--secondary">
                {t("planner.form.viewPosted")}
              </Link>
              <Link href={`/planner?week=${posted.date}`} className="btn btn--ghost">
                {t("planner.form.toWeek")}
              </Link>
            </div>
          </div>
        ) : null}

        <Select
          id="f-dept"
          name="departmentId"
          label={t("form.opdracht.department")}
          placeholder={t("planner.form.department.choose")}
          options={departments.map((d) => ({ value: d.id, label: d.name }))}
          value={v.departmentId}
          onChange={(e) => set("departmentId", e.target.value)}
          error={err("departmentId")}
          required
        />

        <fieldset className="field segmented" aria-describedby={errors.function ? "f-fn-error" : undefined} aria-invalid={errors.function ? true : undefined}>
          <legend className="field__label">{t("form.opdracht.function")}</legend>
          <div className="segmented__options">
            {FUNCTIONS.map((f, i) => (
              <label key={f} className="segmented__option">
                <input
                  type="radio"
                  name="function"
                  id={i === 0 ? "f-fn" : undefined}
                  value={f}
                  checked={v.function === f}
                  disabled={functionLocked && v.function !== f}
                  onChange={() => set("function", f)}
                  required
                />
                <span>{t(`function.${f}`)}</span>
              </label>
            ))}
          </div>
          {functionLocked ? (
            <>
              <input type="hidden" name="function" value={v.function} />
              <p className="field__hint">{t("planner.form.function.locked")}</p>
            </>
          ) : null}
          {errors.function ? (
            <p className="field__error" id="f-fn-error">
              <span aria-hidden="true">!</span>
              <span>{t(errors.function)}</span>
            </p>
          ) : null}
        </fieldset>

        <Field id="f-date" name="date" type="date" label={t("form.opdracht.date")} min={mode === "new" ? today : undefined} value={v.date} onChange={(e) => set("date", e.target.value)} error={err("date")} required />

        <div className="pl-times">
          <Field id="f-start" name="start" type="time" step={900} label={t("form.opdracht.start")} value={v.start} onChange={(e) => set("start", e.target.value)} error={err("start")} required />
          <Field id="f-end" name="end" type="time" step={900} label={t("form.opdracht.end")} value={v.end} onChange={(e) => set("end", e.target.value)} error={err("end")} required />
          <Select
            id="f-break"
            name="breakMin"
            label={t("form.opdracht.break")}
            options={[...new Set(["0", "15", "30", "45", "60", v.breakMin || "0"])].sort((a, b) => Number(a) - Number(b)).map((m) => ({ value: m, label: m === "0" ? t("form.opdracht.break.none") : `${m} min` }))}
            value={v.breakMin}
            onChange={(e) => set("breakMin", e.target.value)}
            error={err("breakMin")}
          />
        </div>
        <p className={["pl-duration", "mono", dur && !dur.ok && "pl-duration--error"].filter(Boolean).join(" ")} aria-live="polite">
          {dur && !dur.ok ? <Icon name="circleAlert" size={16} /> : null}
          <span>{durationText}</span>
        </p>

        {mode === "new" ? (
          <Select
            id="f-count"
            name="count"
            label={t("planner.form.count")}
            hint={t("planner.form.count.hint")}
            options={Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
            value={v.count}
            onChange={(e) => set("count", e.target.value)}
            error={err("count")}
          />
        ) : null}

        <div>
          <Field
            id="f-rate"
            name="rate"
            inputMode="decimal"
            autoComplete="off"
            label={t("form.opdracht.rate")}
            optionalLabel={t("common.optional")}
            hint={t("form.opdracht.rate.hint")}
            value={v.rate}
            onChange={(e) => set("rate", e.target.value)}
            error={err("rateCents")}
            placeholder="42,50"
          />
          {rateLow ? (
            <p className="pl-ratenote" role="status">
              {t("form.opdracht.rateNote")}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="switch" htmlFor="f-urgent">
            <input type="checkbox" role="switch" id="f-urgent" name="urgent" checked={v.urgent} onChange={(e) => set("urgent", e.target.checked)} aria-describedby="f-urgent-hint" />
            <span className="switch__track" aria-hidden="true" />
            <span className="switch__label">{t("form.opdracht.urgent")}</span>
          </label>
          <p className="field__hint" id="f-urgent-hint">
            {t("form.opdracht.urgent.hint")}
          </p>
        </div>

        <TextArea
          id="f-notes"
          name="notes"
          label={t("form.opdracht.notes")}
          optionalLabel={t("common.optional")}
          hint={
            <>
              {t("form.opdracht.notes.hint")} <span className="mono">{t("form.opdracht.notes.counter", { n: v.notes.length })}</span>
            </>
          }
          maxLength={200}
          rows={3}
          value={v.notes}
          onChange={(e) => set("notes", e.target.value.slice(0, 200))}
          error={err("notes")}
        />

        <div className="pl-form__footer">
          {mode === "edit" && shiftId ? (
            <Link href={`/planner/opdrachten/${shiftId}`} className="btn btn--secondary">
              {t("common.back")}
            </Link>
          ) : null}
          <SubmitButton pendingLabel={t("common.saving")}>{mode === "edit" ? t("form.opdracht.submitEdit") : t("form.opdracht.submitNew")}</SubmitButton>
        </div>
      </form>

      <aside className="pl-aside" aria-label={t("form.opdracht.preview")}>
        <h2 className="eyebrow">{t("form.opdracht.preview")}</h2>
        {v.function && dept && v.date && dur?.ok ? (
          <div className="preview-strip">
            <p className="preview-strip__rate mono">
              {typeof cents === "number" && !Number.isNaN(cents) ? (
                <>
                  {money(cents, locale)}
                  <span className="strip__unit">{t("common.perHour")}</span>
                </>
              ) : (
                t("common.rateUnknown")
              )}
            </p>
            <p className="mono preview-strip__time">
              {dayShort(v.date, locale)} · {v.start}–{v.end}
              {dur.overnight ? <span className="nextday">{t("common.nextDay")}</span> : null}
            </p>
            <p className="muted mono">
              {hoursShort(dur.worked, locale)} · {breakMin ? t("common.breakMin", { m: breakMin }) : t("common.noBreak")}
            </p>
            <p className="preview-strip__fn">
              {t(`function.${v.function}`)}
              {v.urgent ? <span className="preview-strip__urgent"> · {t("status.urgent")}</span> : null}
            </p>
            <p>
              {institutionName} · {dept.name}
            </p>
            {dept.address ? (
              <p className="muted">
                <Icon name="mapPin" size={16} /> {dept.address}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="muted">{t("planner.form.preview.empty")}</p>
        )}

        <h2 className="eyebrow pl-aside__h">{t("form.opdracht.arrivalPreview")}</h2>
        {dept ? (
          dept.address || dept.arrivalInfo || dept.contactName ? (
            <dl className="facts facts--compact">
              {dept.address ? (
                <>
                  <dt>{t("planner.detail.address")}</dt>
                  <dd>{dept.address}</dd>
                </>
              ) : null}
              {dept.arrivalInfo ? (
                <>
                  <dt>{t("planner.detail.arrival")}</dt>
                  <dd>{dept.arrivalInfo}</dd>
                </>
              ) : null}
              {dept.contactName || dept.contactPhone ? (
                <>
                  <dt>{t("planner.detail.contact")}</dt>
                  <dd>
                    {dept.contactName} {dept.contactPhone ? <span className="mono">{dept.contactPhone}</span> : null}
                  </dd>
                </>
              ) : null}
            </dl>
          ) : (
            <p className="muted">{t("planner.form.arrival.none")}</p>
          )
        ) : (
          <p className="muted">{t("planner.form.department.first")}</p>
        )}
      </aside>
    </div>
  );
}
