"use client";

/**
 * "Aanbieden aan…" (D1, B-DBA-2): candidates that match; rows that cannot be offered explain why
 * (functie, niet beschikbaar, overlap, BIG gate). The zzp'er decides; the dialog says so.
 */
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { translator } from "@/i18n/messages";
import { CANCEL_REASONS_BY_ROLE, type Locale } from "@/lib/constants";
import { centsInput, money } from "./format";
import { ConfirmButton, RadioGroup } from "./forms";
import type { FormAction } from "./result";

export interface Candidate {
  zzpProfileId: string;
  name: string;
  functions: string[];
  ownRateCents: number | null;
  blockedReason: "function" | "unavailable" | "overlap" | "big" | "inactive" | null;
}

function OfferButton({ locale, shiftId, c, action, defaultHours }: { locale: Locale; shiftId: string; c: Candidate; action: FormAction; defaultHours: number }) {
  const t = translator(locale);
  const [rate, setRate] = useState(centsInput(c.ownRateCents, locale));
  const hours = [...new Set([24, defaultHours, 72, 168])].sort((a, b) => a - b);
  return (
    <ConfirmButton
      action={action}
      values={{ shiftId, zzpProfileId: c.zzpProfileId }}
      trigger={t("admin.detail.offer.button", { name: c.name })}
      title={t("admin.detail.offer.button", { name: c.name })}
      body={<p>{t("admin.detail.offer.note", { name: c.name })}</p>}
      confirmLabel={t("admin.detail.offer")}
      confirmVariant="primary"
      backLabel={t("common.back")}
      pendingLabel={t("common.saving")}
    >
      <Field
        id={`offer-rate-${c.zzpProfileId}`}
        name="rateCents"
        inputMode="decimal"
        label={t("form.opdracht.rate")}
        optionalLabel={t("common.optional")}
        hint={t("admin.offer.rate.hint")}
        value={rate}
        onChange={(e) => setRate(e.target.value)}
      />
      <Select
        id={`offer-hours-${c.zzpProfileId}`}
        name="validHours"
        label={t("admin.offer.validHours")}
        defaultValue={String(defaultHours)}
        options={hours.map((h) => ({ value: String(h), label: t("admin.offer.hours", { n: h }) }))}
      />
    </ConfirmButton>
  );
}

export function OfferPanel({ locale, shiftId, candidates, action, defaultHours }: { locale: Locale; shiftId: string; candidates: Candidate[]; action: FormAction; defaultHours: number }) {
  const t = translator(locale);
  const sorted = [...candidates].sort((a, b) => Number(a.blockedReason !== null) - Number(b.blockedReason !== null));
  return (
    <ul className="adm-candidates">
      {sorted.map((c) => (
        <li key={c.zzpProfileId} className={c.blockedReason ? "adm-candidate adm-candidate--blocked" : "adm-candidate"}>
          <div className="adm-candidate__text">
            <span className="adm-candidate__name">{c.name}</span>
            <span className="muted">
              {c.functions.map((f) => t(`function.${f}`)).join(", ")}
              {c.ownRateCents !== null ? (
                <>
                  {" · "}
                  <span className="mono">
                    {money(c.ownRateCents, locale)} {t("common.perHour")}
                  </span>
                </>
              ) : null}
            </span>
            {c.blockedReason ? <span className="adm-candidate__why">{t(`admin.detail.offer.disabled.${c.blockedReason}`)}</span> : null}
          </div>
          {c.blockedReason ? null : <OfferButton locale={locale} shiftId={shiftId} c={c} action={action} defaultHours={defaultHours} />}
        </li>
      ))}
    </ul>
  );
}

/** Cancel dialog (ui-spec 3.6): summary, cancellation terms + version, fixed reasons (admin: all four), consequence. */
export function CancelOpdracht({
  locale,
  id,
  summary,
  termsText,
  termsVersion,
  action,
}: {
  locale: Locale;
  id: string;
  summary: string;
  termsText: string;
  termsVersion: string;
  action: FormAction;
}) {
  const t = translator(locale);
  return (
    <ConfirmButton
      action={action}
      values={{ id }}
      trigger={t("cancel.confirm")}
      triggerVariant="danger"
      triggerSize="md"
      title={t("cancel.title")}
      body={
        <>
          <p>
            <strong>{summary}</strong>
          </p>
          <div className="adm-terms">
            <p className="eyebrow">{t("cancel.termsTitle")}</p>
            <p>{termsText}</p>
            <p className="muted">{t("cancel.terms.version", { version: termsVersion })}</p>
          </div>
          <p>{t("cancel.consequence.client")}</p>
        </>
      }
      confirmLabel={t("cancel.confirm")}
      backLabel={t("cancel.keep")}
      pendingLabel={t("common.saving")}
    >
      <RadioGroup name="reasonCode" legend={t("cancel.reason")} options={CANCEL_REASONS_BY_ROLE.admin.map((r) => ({ value: r, label: t(`cancel.reason.${r}`) }))} />
    </ConfirmButton>
  );
}
