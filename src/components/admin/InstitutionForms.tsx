"use client";

/** Forms for instellingen (name, plaats, max tarief) and afdelingen (adres, aankomstinfo, contact). */
import { useRouter } from "next/navigation";
import { useActionState, useId, useRef } from "react";
import { Field, SubmitButton, TextArea } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { Locale } from "@/lib/constants";
import { centsInput } from "./format";
import { ErrorBox, fieldError, Hidden, useResultEffect } from "./forms";
import type { FormAction } from "./result";

export function InstitutionForm({
  locale,
  action,
  initial,
  mode,
}: {
  locale: Locale;
  action: FormAction<{ id: string }> | FormAction;
  initial?: { id: string; name: string; city: string; maxRateCents: number | null };
  mode: "new" | "edit";
}) {
  const t = translator(locale);
  const router = useRouter();
  const uid = useId();
  const [state, formAction] = useActionState(action as FormAction<{ id?: string }>, null);
  useResultEffect(state, (s) => {
    if (mode === "new" && s.data?.id) router.push(`/beheer/instellingen/${s.data.id}`);
  });
  const ids = { name: `${uid}-name`, city: `${uid}-city`, maxRateCents: `${uid}-max`, departmentName: `${uid}-dept` };
  return (
    <form action={formAction} className="adm-form" noValidate>
      {initial ? <Hidden values={{ id: initial.id }} /> : null}
      <ErrorBox state={state} fieldIds={ids} />
      <Field id={ids.name} name="name" label={t("admin.inst.name")} defaultValue={initial?.name} error={fieldError(state, "name")} required maxLength={80} />
      <Field id={ids.city} name="city" label={t("admin.inst.city")} defaultValue={initial?.city} error={fieldError(state, "city")} maxLength={60} optionalLabel={t("common.optional")} />
      <Field
        id={ids.maxRateCents}
        name="maxRateCents"
        inputMode="decimal"
        label={t("admin.inst.maxRate")}
        optionalLabel={t("common.optional")}
        hint={t("admin.inst.maxRate.hint")}
        defaultValue={centsInput(initial?.maxRateCents, locale)}
        error={fieldError(state, "maxRateCents")}
      />
      {mode === "new" ? (
        <Field id={ids.departmentName} name="departmentName" label={t("admin.inst.firstDept")} hint={t("admin.inst.firstDept.hint")} error={fieldError(state, "departments.0.name")} maxLength={80} required />
      ) : null}
      <div className="adm-form-actions">
        <SubmitButton variant="primary" pendingLabel={t("common.saving")}>
          {mode === "new" ? t("admin.inst.add") : t("common.saveChanges")}
        </SubmitButton>
      </div>
    </form>
  );
}

export interface DepartmentValues {
  id: string;
  name: string;
  address: string;
  arrivalInfo: string;
  contactName: string;
  contactPhone: string;
}

export function DepartmentForm({
  locale,
  institutionId,
  action,
  initial,
  submitLabel,
}: {
  locale: Locale;
  institutionId: string;
  action: FormAction;
  initial?: DepartmentValues;
  submitLabel: string;
}) {
  const t = translator(locale);
  const uid = useId();
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(action, null);
  useResultEffect(state, () => {
    if (!initial) ref.current?.reset();
  });
  const ids = { name: `${uid}-n`, address: `${uid}-a`, arrivalInfo: `${uid}-i`, contactName: `${uid}-c`, contactPhone: `${uid}-p` };
  return (
    <form ref={ref} action={formAction} className="adm-form" noValidate>
      <Hidden values={{ institutionId, departmentId: initial?.id }} />
      <ErrorBox state={state} fieldIds={ids} />
      <Field id={ids.name} name="name" label={t("admin.inst.dept.name")} defaultValue={initial?.name} error={fieldError(state, "name")} required maxLength={80} />
      <Field id={ids.address} name="address" label={t("admin.inst.dept.address")} defaultValue={initial?.address} error={fieldError(state, "address")} maxLength={160} autoComplete="off" />
      <TextArea
        id={ids.arrivalInfo}
        name="arrivalInfo"
        label={t("admin.inst.dept.arrival")}
        optionalLabel={t("common.optional")}
        hint={t("admin.inst.dept.arrival.hint")}
        defaultValue={initial?.arrivalInfo}
        error={fieldError(state, "arrivalInfo")}
        maxLength={300}
        rows={3}
      />
      <div className="adm-form-row adm-form-row--2">
        <Field id={ids.contactName} name="contactName" label={t("admin.inst.dept.contactName")} defaultValue={initial?.contactName} error={fieldError(state, "contactName")} maxLength={80} autoComplete="off" />
        <Field
          id={ids.contactPhone}
          name="contactPhone"
          type="tel"
          inputMode="tel"
          label={t("admin.inst.dept.contactPhone")}
          defaultValue={initial?.contactPhone}
          error={fieldError(state, "contactPhone")}
          maxLength={30}
          autoComplete="off"
        />
      </div>
      <div className="adm-form-actions">
        <SubmitButton variant={initial ? "secondary" : "primary"} pendingLabel={t("common.saving")}>
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
