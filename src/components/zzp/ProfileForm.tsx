"use client";

import { useState } from "react";
import { Button, Dialog, Field, FormErrorSummary, SubmitButton } from "@/components/ui";
import { requestDeletionAction, updateProfileAction, withdrawDeletionAction } from "@/app/zzp/actions";
import { ErrorLine } from "./ErrorLine";
import { fmtDate } from "./format";
import { useLocale, useT } from "./i18n";
import { useRunner } from "./useRunner";

/** Server field names → form field ids. */
const FIELD_IDS: Record<string, string> = { name: "name", phone: "phone", kvkNumber: "kvkNumber", ownRateCents: "ownRate", ownRate: "ownRate" };

/** Own details: name, phone, "Mijn uurtarief" (B-DBA-6), KvK. Errors inline + summary on submit. */
export function ProfileForm({ name, phone, kvkNumber, ownRateCents }: { name: string; phone: string; kvkNumber: string; ownRateCents: number | null }) {
  const t = useT();
  const locale = useLocale();
  const { run, submit, pending, error, message } = useRunner();
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(error?.fields ?? {})) fields[FIELD_IDS[k] ?? k] = t(v, error?.params);
  const summary = Object.entries(fields).map(([fieldId, msg]) => ({ fieldId, message: msg }));
  const rateDefault = ownRateCents !== null ? (ownRateCents / 100).toFixed(2).replace(".", locale === "nl" ? "," : ".") : "";

  return (
    <form
      noValidate
      className="zform"
      onSubmit={submit(async (fd) => {
        const res = await run(() => updateProfileAction(fd), { success: t("zzp.profile.saved") });
        if (res && !res.ok && res.fields) {
          requestAnimationFrame(() => document.querySelector<HTMLElement>(".zform .form-summary")?.focus());
        }
      })}
    >
      <FormErrorSummary title={t("errors.validation")} errors={summary} />
      {!summary.length ? <ErrorLine message={message} /> : null}
      <Field id="name" name="name" label={t("zzp.profile.name")} defaultValue={name} autoComplete="name" required maxLength={80} error={fields.name} />
      <Field id="phone" name="phone" type="tel" label={t("zzp.profile.phone")} defaultValue={phone} autoComplete="tel" inputMode="tel" optionalLabel={t("common.optional")} error={fields.phone} />
      <div className="field">
        <label className="field__label" htmlFor="ownRate">
          {t("zzp.profile.rate")} <span className="field__optional">{t("common.optional")}</span>
        </label>
        <div className="zmoney">
          <span aria-hidden="true">€</span>
          <input
            id="ownRate"
            name="ownRate"
            className="input num"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={rateDefault}
            aria-invalid={fields.ownRate ? true : undefined}
            aria-describedby={fields.ownRate ? "ownRate-error ownRate-hint" : "ownRate-hint"}
          />
          <span className="zmoney__unit" aria-hidden="true">
            {t("common.perHour")}
          </span>
        </div>
        <p className="field__hint" id="ownRate-hint">
          {t("zzp.profile.rate.hint")}
        </p>
        <ErrorLine message={fields.ownRate ?? null} id="ownRate-error" />
      </div>
      <Field
        id="kvkNumber"
        name="kvkNumber"
        label={t("zzp.profile.kvk")}
        defaultValue={kvkNumber}
        inputMode="numeric"
        autoComplete="off"
        maxLength={8}
        pattern="\d{8}"
        className="num"
        optionalLabel={t("common.optional")}
        error={fields.kvkNumber ? t("zzp.profile.kvk.error") : null}
      />
      <div className="zform__submit">
        <Button type="submit" pending={pending} pendingLabel={t("common.saving")}>
          {t("common.save")}
        </Button>
      </div>
    </form>
  );
}

/** "Account verwijderen aanvragen" with confirm dialog, or the pending state with "Verzoek intrekken" (B-DSR-3). */
export function DeletionControls({ requestedAt }: { requestedAt: string | null }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const { run, message } = useRunner();

  if (requestedAt) {
    return (
      <div className="zactions">
        <p className="zdeletion-pending">{t("zzp.profile.delete.pending", { date: fmtDate(requestedAt, locale) })}</p>
        <form action={async () => void (await run(() => withdrawDeletionAction(), { success: t("zzp.profile.delete.withdrawn") }))}>
          <SubmitButton variant="secondary" pendingLabel={t("common.saving")}>
            {t("zzp.profile.delete.withdraw")}
          </SubmitButton>
        </form>
        <ErrorLine message={message} />
      </div>
    );
  }
  return (
    <div className="zactions">
      <Button variant="secondary" className="zdanger-outline" onClick={() => setOpen(true)} aria-haspopup="dialog">
        {t("zzp.profile.delete")}
      </Button>
      <ErrorLine message={!open ? message : null} />
      <Dialog open={open} onClose={() => setOpen(false)} title={t("zzp.profile.delete.confirm.title")}>
        <p>{t("zzp.profile.delete.confirm.body")}</p>
        <ErrorLine message={message} />
        <form
          action={async () => {
            const res = await run(() => requestDeletionAction(), { success: t("zzp.profile.delete.requested") });
            if (res?.ok) setOpen(false);
          }}
        >
          <div className="zdialog__actions">
            <Button block variant="secondary" onClick={() => setOpen(false)} data-autofocus>
              {t("common.back")}
            </Button>
            <SubmitButton block variant="danger" pendingLabel={t("common.saving")}>
              {t("zzp.profile.delete.confirm.button")}
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
