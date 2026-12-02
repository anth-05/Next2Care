"use client";

/** Settings form (/beheer/voorwaarden): cancellation terms NL/EN with {hours}, version, free-cancel hours, payment term. */
import { useActionState, useId, useState } from "react";
import { Field, SubmitButton, TextArea } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { Locale } from "@/lib/constants";
import { ErrorBox, fieldError, useResultEffect } from "./forms";
import type { FormAction } from "./result";

export function SettingsForm({
  locale,
  action,
  initial,
}: {
  locale: Locale;
  action: FormAction;
  initial: { cancellationTermsNl: string; cancellationTermsEn: string; termsVersion: string; freeCancelHours: number; paymentTermDays: number };
}) {
  const t = translator(locale);
  const uid = useId();
  const [state, formAction] = useActionState(action, null);
  useResultEffect(state);
  const [hours, setHours] = useState(String(initial.freeCancelHours));
  const [nl, setNl] = useState(initial.cancellationTermsNl);
  const [version, setVersion] = useState(initial.termsVersion);
  const ids = {
    cancellationTermsNl: `${uid}-nl`,
    cancellationTermsEn: `${uid}-en`,
    termsVersion: `${uid}-v`,
    freeCancelHours: `${uid}-h`,
    paymentTermDays: `${uid}-d`,
  };
  return (
    <form action={formAction} className="adm-form" noValidate>
      <ErrorBox state={state} fieldIds={ids} />
      <div className="adm-form-row adm-form-row--2">
        <Field id={ids.freeCancelHours} name="freeCancelHours" type="number" inputMode="numeric" min={0} max={720} label={t("admin.settings.freeCancelHours")} hint={t("admin.settings.freeCancelHours.hint")} value={hours} onChange={(e) => setHours(e.target.value)} error={fieldError(state, "freeCancelHours")} required />
        <Field id={ids.paymentTermDays} name="paymentTermDays" type="number" inputMode="numeric" min={0} max={365} label={t("admin.settings.paymentTermDays")} hint={t("admin.settings.paymentTermDays.hint")} defaultValue={initial.paymentTermDays} error={fieldError(state, "paymentTermDays")} required />
      </div>
      <TextArea id={ids.cancellationTermsNl} name="cancellationTermsNl" lang="nl" rows={5} maxLength={4000} label={t("admin.settings.termsNl")} hint={t("admin.settings.terms.hint")} value={nl} onChange={(e) => setNl(e.target.value)} error={fieldError(state, "cancellationTermsNl")} />
      <div className="adm-terms" aria-live="polite">
        <p className="eyebrow">{t("admin.settings.preview")}</p>
        <p lang="nl">{nl.replace(/\{hours\}/g, hours || "0")}</p>
      </div>
      <TextArea id={ids.cancellationTermsEn} name="cancellationTermsEn" lang="en" rows={5} maxLength={4000} label={t("admin.settings.termsEn")} hint={t("admin.settings.terms.hint")} defaultValue={initial.cancellationTermsEn} error={fieldError(state, "cancellationTermsEn")} />
      <Field id={ids.termsVersion} name="termsVersion" label={t("admin.settings.version")} hint={t("admin.settings.version.hint")} value={version} onChange={(e) => setVersion(e.target.value)} error={fieldError(state, "termsVersion")} required maxLength={40} />
      {version.trim() !== initial.termsVersion ? (
        <p className="adm-ratewarning" role="note">
          {t("admin.settings.version.changed")}
        </p>
      ) : null}
      <div className="adm-form-actions">
        <SubmitButton variant="primary" pendingLabel={t("common.saving")}>
          {t("common.saveChanges")}
        </SubmitButton>
      </div>
    </form>
  );
}
