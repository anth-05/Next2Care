"use client";

import { useId, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { cancelPlacementAction } from "@/app/zzp/actions";
import { CANCEL_REASONS_BY_ROLE } from "@/lib/constants";
import type { ShiftDTO } from "@/server/services/shiftView";
import { ErrorLine } from "./ErrorLine";
import { useLocale, useT } from "./i18n";
import { ShiftFacts } from "./ShiftFacts";
import { useRunner } from "./useRunner";

/**
 * Cancel own placement (B-DBA-9): opdracht summary, the cancellation terms text from settings (with
 * version) before confirming, fixed reasons only (B-SEC-10), who gets a melding. "Terug" has focus.
 * After hours are submitted the button is replaced by `cancel.blocked.hours`.
 */
export function CancelPlacement({ s, termsText, termsVersion, late, freeCancelHours }: { s: ShiftDTO; termsText: string; termsVersion: string; late: boolean; freeCancelHours: number }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const { run, submit, pending, message, fieldError, clear } = useRunner();
  const groupId = useId();
  if (!s.canCancel || s.hours) {
    return <p className="zactions__blocked">{t("cancel.blocked.hours")}</p>;
  }
  const reasonError = fieldError("reasonCode");
  const close = () => {
    clear();
    setOpen(false);
  };
  return (
    <>
      <Button variant="ghost" className="zcancel-btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        {t("zzp.cancel")}
      </Button>
      <Dialog open={open} onClose={close} title={t("cancel.title")}>
        <ShiftFacts s={s} locale={locale} compact showArrival={false} />
        <section className="zterms" aria-labelledby={`cterms-${s.id}`}>
          <h3 id={`cterms-${s.id}`}>{t("cancel.termsTitle")}</h3>
          {late ? <p className="zterms__late">{t("cancel.terms.late", { hours: freeCancelHours })}</p> : null}
          <p>{termsText}</p>
          <p className="zterms__version">{t("cancel.terms.version", { version: termsVersion })}</p>
        </section>
        <form
          noValidate
          onSubmit={submit(async (fd) => {
            const res = await run(() => cancelPlacementAction(s.id, fd), { success: t("cancel.done") });
            if (res?.ok) setOpen(false);
          })}
        >
          <fieldset className="zradios" aria-describedby={reasonError ? `${groupId}-err` : undefined} aria-invalid={reasonError ? true : undefined}>
            <legend className="field__label">{t("cancel.reason")}</legend>
            {CANCEL_REASONS_BY_ROLE.zzp.map((code) => (
              <label key={code} className="zradio">
                <input type="radio" name="reasonCode" value={code} required />
                <span>{t(`cancel.reason.${code}`)}</span>
              </label>
            ))}
            <ErrorLine message={reasonError} id={`${groupId}-err`} />
          </fieldset>
          <p className="zdialog__meta">{t("cancel.consequence.zzp")}</p>
          {!reasonError ? <ErrorLine message={message} /> : null}
          <div className="zdialog__actions">
            <Button block variant="secondary" onClick={close} data-autofocus>
              {t("cancel.keep")}
            </Button>
            <Button type="submit" block variant="danger" pending={pending} pendingLabel={t("common.saving")}>
              {t("cancel.confirm")}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
