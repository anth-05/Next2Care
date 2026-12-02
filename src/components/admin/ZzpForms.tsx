"use client";

/** Admin forms on /beheer/zzp/[id]: profile (name, functions, own rate, KvK, phone) and checks (B-CHK-1..3). */
import { useActionState, useId } from "react";
import { Field, Select, SubmitButton } from "@/components/ui";
import { translator } from "@/i18n/messages";
import { BIG_RESULTS, FUNCTIONS, type Locale } from "@/lib/constants";
import { centsInput, isoDay } from "./format";
import { ErrorBox, fieldError, Hidden, useResultEffect } from "./forms";
import { Icon } from "./Icon";
import type { FormAction } from "./result";

export function ZzpProfileForm({
  locale,
  action,
  initial,
}: {
  locale: Locale;
  action: FormAction;
  initial: { id: string; name: string; phone: string; kvkNumber: string; ownRateCents: number | null; functions: string[] };
}) {
  const t = translator(locale);
  const uid = useId();
  const [state, formAction] = useActionState(action, null);
  useResultEffect(state);
  const ids = { name: `${uid}-n`, phone: `${uid}-p`, kvkNumber: `${uid}-k`, ownRateCents: `${uid}-r`, functions: `${uid}-f` };
  const fnErr = fieldError(state, "functions");
  return (
    <form action={formAction} className="adm-form" noValidate>
      <Hidden values={{ id: initial.id }} />
      <ErrorBox state={state} fieldIds={ids} />
      <Field id={ids.name} name="name" label={t("zzp.profile.name")} defaultValue={initial.name} error={fieldError(state, "name")} required maxLength={80} />
      <fieldset className="adm-checks" id={ids.functions} aria-describedby={fnErr ? `${ids.functions}-err` : undefined}>
        <legend className="field__label">{t("zzp.profile.functions")}</legend>
        {FUNCTIONS.map((f) => (
          <label key={f} className="check">
            <input type="checkbox" name="functions" value={f} defaultChecked={initial.functions.includes(f)} />
            <span>{t(`function.${f}`)}</span>
          </label>
        ))}
        {fnErr ? (
          <p className="field__error" id={`${ids.functions}-err`}>
            <span aria-hidden="true">!</span>
            <span>{fnErr}</span>
          </p>
        ) : null}
      </fieldset>
      <Field
        id={ids.ownRateCents}
        name="ownRateCents"
        inputMode="decimal"
        label={t("zzp.profile.rate")}
        optionalLabel={t("common.optional")}
        hint={t("admin.zzp.rate.hint")}
        defaultValue={centsInput(initial.ownRateCents, locale)}
        error={fieldError(state, "ownRateCents")}
      />
      <div className="adm-form-row adm-form-row--2">
        <Field id={ids.kvkNumber} name="kvkNumber" inputMode="numeric" label={t("zzp.profile.kvk")} defaultValue={initial.kvkNumber} error={fieldError(state, "kvkNumber")} maxLength={8} optionalLabel={t("common.optional")} />
        <Field id={ids.phone} name="phone" type="tel" inputMode="tel" label={t("zzp.profile.phone")} defaultValue={initial.phone} error={fieldError(state, "phone")} maxLength={30} optionalLabel={t("common.optional")} />
      </div>
      <div className="adm-form-actions">
        <SubmitButton variant="secondary" pendingLabel={t("common.saving")}>
          {t("common.saveChanges")}
        </SubmitButton>
      </div>
    </form>
  );
}

export interface ChecksValues {
  bigNumber: string | null;
  bigResult: string | null;
  bigCheckedAt: string | null;
  bigCheckedByName: string | null;
  vogSeenAt: string | null;
  vogIssueDate: string | null;
  vogCheckedByName: string | null;
  kvkCheckedAt: string | null;
  wtzaCheckedAt: string | null;
  diplomaCheckedAt: string | null;
}

export function ZzpChecksForm({ locale, action, id, initial, today }: { locale: Locale; action: FormAction; id: string; initial: ChecksValues; today: string }) {
  const t = translator(locale);
  const uid = useId();
  const [state, formAction] = useActionState(action, null);
  useResultEffect(state);
  const d = (v: string | null) => (v ? isoDay(v) : "");
  const ids: Record<string, string> = {};
  for (const k of ["bigNumber", "bigResult", "bigCheckedAt", "vogSeenAt", "vogIssueDate", "kvkCheckedAt", "wtzaCheckedAt", "diplomaCheckedAt"]) ids[k] = `${uid}-${k}`;
  const date = (k: keyof ChecksValues, label: string, value: string) => (
    <Field id={ids[k]} name={k} type="date" max={today} label={label} optionalLabel={t("common.optional")} defaultValue={value} error={fieldError(state, k)} />
  );
  return (
    <form action={formAction} className="adm-form" noValidate>
      <Hidden values={{ id }} />
      <ErrorBox state={state} fieldIds={ids} />
      <fieldset className="adm-fieldset">
        <legend>BIG</legend>
        <Field id={ids.bigNumber} name="bigNumber" inputMode="numeric" label={t("admin.zzp.big.number")} optionalLabel={t("common.optional")} defaultValue={initial.bigNumber ?? ""} error={fieldError(state, "bigNumber")} maxLength={11} />
        <a href="https://zoeken.bigregister.nl" target="_blank" rel="noopener noreferrer" className="btn btn--secondary btn--sm adm-extlink">
          {t("admin.zzp.big.open")}
          <Icon name="external" size={16} />
          <span className="sr-only"> {t("admin.zzp.big.open.sr")}</span>
        </a>
        <Select
          id={ids.bigResult}
          name="bigResult"
          label={t("admin.zzp.big.result")}
          defaultValue={initial.bigResult ?? ""}
          placeholder={t("zzp.profile.checks.none")}
          options={BIG_RESULTS.map((r) => ({ value: r, label: t(`admin.zzp.big.result.${r}`) }))}
          error={fieldError(state, "bigResult")}
        />
        {date("bigCheckedAt", t("admin.zzp.big.checkedAt"), d(initial.bigCheckedAt))}
        {initial.bigCheckedByName ? (
          <p className="field__hint">
            {t("admin.zzp.big.checkedBy")}: {initial.bigCheckedByName}
          </p>
        ) : null}
      </fieldset>
      <fieldset className="adm-fieldset">
        <legend>VOG</legend>
        {date("vogSeenAt", t("admin.zzp.vog.seenAt"), d(initial.vogSeenAt))}
        {date("vogIssueDate", t("admin.zzp.vog.issueDate"), initial.vogIssueDate ?? "")}
        {initial.vogCheckedByName ? (
          <p className="field__hint">
            {t("admin.zzp.big.checkedBy")}: {initial.vogCheckedByName}
          </p>
        ) : null}
      </fieldset>
      <fieldset className="adm-fieldset">
        <legend>{t("admin.zzp.otherChecks")}</legend>
        {date("kvkCheckedAt", t("admin.zzp.kvk.checkedAt"), d(initial.kvkCheckedAt))}
        {date("wtzaCheckedAt", t("admin.zzp.wtza.checkedAt"), d(initial.wtzaCheckedAt))}
        {date("diplomaCheckedAt", t("admin.zzp.diploma.checkedAt"), d(initial.diplomaCheckedAt))}
      </fieldset>
      <div className="adm-form-actions">
        <SubmitButton variant="primary" pendingLabel={t("common.saving")}>
          {t("admin.zzp.checks.save")}
        </SubmitButton>
      </div>
    </form>
  );
}
