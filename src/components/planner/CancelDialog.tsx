"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { cancelOpdrachtAction } from "@/app/planner/actions";
import { Button, Dialog, useToast } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { CancelReason, Locale } from "@/lib/constants";

/**
 * Cancel dialog (ui-spec 3.6): summary, cancellation terms text + version, fixed reasons (no free text,
 * B-SEC-10), consequence line, "Opdracht annuleren" (danger) and "Terug" (default focus).
 */
export function CancelDialog({
  shiftId,
  locale,
  reasons,
  summary,
  termsText,
  termsVersion,
  lateHours,
}: {
  shiftId: string;
  locale: Locale;
  reasons: readonly CancelReason[];
  summary: string;
  termsText: string;
  termsVersion: string;
  /** Set when the start time is within the free-cancel window. */
  lateHours: number | null;
}) {
  const t = useMemo(() => translator(locale), [locale]);
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const confirm = () => {
    if (!reason) {
      setError(t("cancel.reason.error"));
      document.getElementById(`cancel-reason-${reasons[0]}`)?.focus();
      return;
    }
    start(async () => {
      const res = await cancelOpdrachtAction(shiftId, reason);
      if (!res.ok) {
        setError(t(res.fields?.reasonCode ?? res.messageKey, res.params));
        return;
      }
      setOpen(false);
      toast.show(t("cancel.done"));
      router.refresh();
    });
  };

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        {t("cancel.confirm")}
      </Button>
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={t("cancel.title")}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} data-autofocus disabled={pending}>
              {t("cancel.keep")}
            </Button>
            <Button variant="danger" onClick={confirm} pending={pending} pendingLabel={t("common.saving")}>
              {t("cancel.confirm")}
            </Button>
          </>
        }
      >
        <p className="mono">{summary}</p>
        <section className="terms-box" aria-labelledby="cancel-terms-h">
          <h3 id="cancel-terms-h">{t("cancel.termsTitle")}</h3>
          {lateHours !== null ? <p className="terms-box__late">{t("cancel.terms.late", { hours: lateHours })}</p> : null}
          <p>{termsText}</p>
          <p className="muted terms-box__version">{t("cancel.terms.version", { version: termsVersion })}</p>
        </section>
        <fieldset className="field radios" aria-describedby={error ? "cancel-reason-error" : undefined}>
          <legend className="field__label">{t("cancel.reason")}</legend>
          {reasons.map((r) => (
            <label key={r} className="check" htmlFor={`cancel-reason-${r}`}>
              <input
                type="radio"
                id={`cancel-reason-${r}`}
                name="reasonCode"
                value={r}
                checked={reason === r}
                onChange={() => {
                  setReason(r);
                  setError(null);
                }}
              />
              <span>{t(`cancel.reason.${r}`)}</span>
            </label>
          ))}
          {error ? (
            <p className="field__error" id="cancel-reason-error" role="alert">
              <span aria-hidden="true">!</span>
              <span>{error}</span>
            </p>
          ) : null}
        </fieldset>
        <p className="muted">{t("cancel.consequence.client")}</p>
      </Dialog>
    </>
  );
}
