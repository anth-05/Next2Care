"use client";

/**
 * Opdracht form for admin (ui-spec 3.6): create on behalf of an institution or edit. Live duration line,
 * admin rate warning at/below the threshold (B-DBA-7, never blocking), afdeling arrival preview,
 * "Nog een opdracht" after create (keeps everything but the date).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useId, useMemo, useRef, useState } from "react";
import { Field, Select, SubmitButton, TextArea } from "@/components/ui";
import { translator } from "@/i18n/messages";
import { FUNCTIONS, type Locale } from "@/lib/constants";
import { addDays, isOvernight, parseEuroToCents, timeProblem, workedMinutes, durationMinutes } from "@/server/rules";
import { dayShort, hoursLong } from "./format";
import { ErrorBox, fieldError, useResultEffect } from "./forms";
import type { FormAction } from "./result";

export interface InstitutionOption {
  id: string;
  name: string;
  maxRateCents: number | null;
  departments: { id: string; name: string; address: string; arrivalInfo: string; contactName: string; contactPhone: string }[];
}

export interface OpdrachtValues {
  id?: string;
  institutionId: string;
  departmentId: string;
  date: string;
  start: string;
  end: string;
  breakMin: number;
  function: string;
  rate: string;
  urgent: boolean;
  notes: string;
}

const BREAKS = [0, 15, 30, 45, 60];

export function OpdrachtForm({
  locale,
  institutions,
  initial,
  today,
  thresholdCents,
  action,
  mode,
}: {
  locale: Locale;
  institutions: InstitutionOption[];
  initial: OpdrachtValues;
  today: string;
  thresholdCents: number;
  action: FormAction<{ ids: string[]; date: string; rateWarning: boolean }> | FormAction<{ id: string }>;
  mode: "new" | "edit";
}) {
  const t = translator(locale);
  const router = useRouter();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(action as FormAction<{ ids?: string[]; id?: string; date?: string }>, null);
  const [inst, setInst] = useState(initial.institutionId);
  const [dept, setDept] = useState(initial.departmentId);
  const [date, setDate] = useState(initial.date);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [brk, setBrk] = useState(initial.breakMin);
  const [rate, setRate] = useState(initial.rate);
  const [notes, setNotes] = useState(initial.notes);
  const [created, setCreated] = useState<{ ids: string[]; date: string } | null>(null);

  useResultEffect(state, (s) => {
    if (mode === "edit" && s.data?.id) {
      router.push(`/beheer/opdrachten/${s.data.id}`);
      return;
    }
    if (s.data?.ids) {
      setCreated({ ids: s.data.ids, date: s.data.date ?? date });
      setDate("");
    }
  });

  const institution = institutions.find((i) => i.id === inst);
  const departments = institution?.departments ?? [];
  const department = departments.find((d) => d.id === dept);
  const rateCents = rate.trim() ? parseEuroToCents(rate) : null;
  const lowRate = rateCents !== null && rateCents <= thresholdCents;

  const durationLine = useMemo(() => {
    if (!start || !end) return null;
    const p = timeProblem(start, end, brk);
    if (p) return { error: true, text: t(p.key) };
    const worked = hoursLong(workedMinutes(start, end, brk), locale);
    if (isOvernight(start, end)) {
      return { error: false, text: t("form.opdracht.duration.overnight", { start, end, nextDate: date ? dayShort(addDays(date, 1), locale) : "+1", worked }) };
    }
    return {
      error: false,
      text: t("form.opdracht.duration", { start, end, worked, total: hoursLong(durationMinutes(start, end), locale), break: brk ? `${brk} min` : t("common.noBreak") }),
    };
  }, [start, end, brk, date, locale, t]);

  const id = (n: string) => `${uid}-${n}`;
  const fieldIds: Record<string, string> = {
    institutionId: id("inst"),
    departmentId: id("dept"),
    date: id("date"),
    start: id("start"),
    end: id("end"),
    breakMin: id("break"),
    function: id("fn"),
    rateCents: id("rate"),
    notes: id("notes"),
  };
  const fnError = fieldError(state, "function");

  return (
    <div className="adm-form-layout">
      <form ref={formRef} action={formAction} className="adm-form" noValidate>
        {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
        <ErrorBox state={state} fieldIds={fieldIds} />

        {created ? (
          <div className="adm-success" role="status">
            <p>{t("admin.form.created", { count: created.ids.length, date: dayShort(created.date, locale) })}</p>
            <p className="adm-success__links">
              <Link href={`/beheer/opdrachten/${created.ids[0]}`}>{t("common.view")}</Link>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setCreated(null);
                  document.getElementById(fieldIds.date)?.focus();
                }}
              >
                {t("form.opdracht.another")}
              </button>
            </p>
          </div>
        ) : null}

        {mode === "new" ? (
          <Select
            id={fieldIds.institutionId}
            name="institutionId"
            label={t("form.opdracht.institution")}
            value={inst}
            onChange={(e) => {
              setInst(e.target.value);
              const next = institutions.find((i) => i.id === e.target.value);
              setDept(next?.departments[0]?.id ?? "");
            }}
            placeholder=""
            options={institutions.map((i) => ({ value: i.id, label: i.name }))}
            error={fieldError(state, "institutionId")}
            required
          />
        ) : (
          <div className="field">
            <span className="field__label">{t("form.opdracht.institution")}</span>
            <p className="adm-readonly">{institution?.name}</p>
          </div>
        )}

        <Select
          id={fieldIds.departmentId}
          name="departmentId"
          label={t("form.opdracht.department")}
          value={dept}
          onChange={(e) => setDept(e.target.value)}
          placeholder=""
          options={departments.map((d) => ({ value: d.id, label: d.name }))}
          error={fieldError(state, "departmentId")}
          required
        />
        {department ? (
          <div className="adm-arrival" aria-label={t("form.opdracht.arrivalPreview")}>
            <p className="eyebrow">{t("form.opdracht.arrivalPreview")}</p>
            {department.address ? <p>{department.address}</p> : null}
            {department.arrivalInfo ? <p className="muted">{department.arrivalInfo}</p> : null}
            {department.contactName ? (
              <p className="muted">
                {department.contactName}
                {department.contactPhone ? `, ${department.contactPhone}` : ""}
              </p>
            ) : null}
            {!department.address || !department.contactName ? <p className="adm-warn-text">{t("admin.inst.dept.incomplete")}</p> : null}
          </div>
        ) : null}

        <fieldset className="adm-segmented" id={fieldIds.function} aria-describedby={fnError ? `${fieldIds.function}-err` : undefined}>
          <legend className="field__label">{t("form.opdracht.function")}</legend>
          <div className="adm-segmented__row">
            {FUNCTIONS.map((f) => (
              <label key={f} className="adm-segmented__opt">
                <input type="radio" name="function" value={f} defaultChecked={initial.function === f} required />
                <span>{t(`function.${f}`)}</span>
              </label>
            ))}
          </div>
          {fnError ? (
            <p className="field__error" id={`${fieldIds.function}-err`}>
              <span aria-hidden="true">!</span>
              <span>{fnError}</span>
            </p>
          ) : null}
        </fieldset>

        <Field id={fieldIds.date} name="date" type="date" label={t("form.opdracht.date")} value={date} min={mode === "new" ? today : undefined} onChange={(e) => setDate(e.target.value)} error={fieldError(state, "date")} required />

        <div className="adm-form-row">
          <Field id={fieldIds.start} name="start" type="time" step={900} label={t("form.opdracht.start")} value={start} onChange={(e) => setStart(e.target.value)} error={fieldError(state, "start")} required />
          <Field id={fieldIds.end} name="end" type="time" step={900} label={t("form.opdracht.end")} value={end} onChange={(e) => setEnd(e.target.value)} error={fieldError(state, "end")} required />
          <Select
            id={fieldIds.breakMin}
            name="breakMin"
            label={t("form.opdracht.break")}
            value={String(brk)}
            onChange={(e) => setBrk(Number(e.target.value))}
            options={BREAKS.map((b) => ({ value: String(b), label: b ? `${b} min` : t("form.opdracht.break.none") }))}
            error={fieldError(state, "breakMin")}
          />
        </div>
        <p className={durationLine?.error ? "adm-duration adm-duration--error mono" : "adm-duration mono"} aria-live="polite">
          {durationLine?.text ?? ""}
        </p>

        <Field
          id={fieldIds.rateCents}
          name="rateCents"
          inputMode="decimal"
          autoComplete="off"
          label={t("form.opdracht.rate")}
          optionalLabel={t("common.optional")}
          hint={institution?.maxRateCents ? `${t("form.opdracht.rate.hint")} ${t("admin.form.maxRate", { rate: (institution.maxRateCents / 100).toFixed(2).replace(".", locale === "nl" ? "," : ".") })}` : t("form.opdracht.rate.hint")}
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          error={fieldError(state, "rateCents")}
        />
        {lowRate ? (
          <div className="adm-ratewarning" role="note">
            {t("form.opdracht.rateWarning", { threshold: (thresholdCents / 100).toFixed(2).replace(".", locale === "nl" ? "," : ".") })}
          </div>
        ) : null}

        <label className="adm-switch" htmlFor={id("urgent")}>
          <input type="checkbox" role="switch" id={id("urgent")} name="urgent" defaultChecked={initial.urgent} aria-describedby={id("urgent-hint")} />
          <span className="adm-switch__text">
            <span className="field__label">{t("form.opdracht.urgent")}</span>
            <span className="field__hint" id={id("urgent-hint")}>
              {t("form.opdracht.urgent.hint")}
            </span>
          </span>
        </label>

        <TextArea
          id={fieldIds.notes}
          name="notes"
          label={t("form.opdracht.notes")}
          optionalLabel={t("common.optional")}
          hint={`${t("form.opdracht.notes.hint")} ${t("form.opdracht.notes.counter", { n: notes.length })}`}
          maxLength={200}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          error={fieldError(state, "notes")}
          rows={3}
        />

        {mode === "new" ? (
          <Select
            id={id("count")}
            name="count"
            label={t("admin.form.count")}
            hint={t("admin.form.count.hint")}
            defaultValue="1"
            options={Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
          />
        ) : null}

        <div className="adm-form-actions">
          <SubmitButton variant="primary" pendingLabel={t("common.saving")}>
            {mode === "new" ? t("form.opdracht.submitNew") : t("form.opdracht.submitEdit")}
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}
