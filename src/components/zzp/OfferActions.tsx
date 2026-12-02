"use client";

import { useState } from "react";
import { Button, Dialog, SubmitButton } from "@/components/ui";
import { acceptOfferAction, declineOfferAction } from "@/app/zzp/actions";
import type { ShiftDTO } from "@/server/services/shiftView";
import { ErrorLine } from "./ErrorLine";
import { fmtDateTime } from "./format";
import { useLocale, useT } from "./i18n";
import { ShiftFacts } from "./ShiftFacts";
import { useRunner } from "./useRunner";

/**
 * "Aanbod bekijken" → sheet with every must-show + cancellation terms, then "Opdracht aannemen" or
 * "Aanbod afwijzen". Accepting is the zzp'er's own last step (B-DBA-2); declining has no effect (B-DBA-1).
 */
export function OfferActions({ s, termsText, termsVersion }: { s: ShiftDTO; termsText: string; termsVersion: string }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const { run, message, clear } = useRunner();
  if (!s.offer) return null;
  const close = () => {
    clear();
    setOpen(false);
  };
  return (
    <div className="zactions">
      <Button onClick={() => setOpen(true)} aria-haspopup="dialog">
        {t("zzp.offer.view")}
      </Button>
      <Dialog open={open} onClose={close} title={t("zzp.offer.sheet.title")}>
        <p className="zdialog__lead">{t("zzp.home.offers.intro")}</p>
        <ShiftFacts s={s} locale={locale} />
        <p className="zdialog__meta num">{t("zzp.offer.validUntil", { datetime: fmtDateTime(s.offer.expiresAt, locale) })}</p>
        <section className="zterms" aria-labelledby={`terms-${s.id}`}>
          <h3 id={`terms-${s.id}`}>{t("cancel.termsTitle")}</h3>
          <p>{termsText}</p>
          <p className="zterms__version">{t("cancel.terms.version", { version: termsVersion })}</p>
        </section>
        <p className="zdialog__reassure">{t("zzp.offer.noPenalty")}</p>
        <ErrorLine message={message} />
        <div className="zdialog__actions">
          <form
            action={async () => {
              const res = await run(() => acceptOfferAction(s.id), { success: t("toast.offerAccepted") });
              if (res?.ok) setOpen(false);
            }}
          >
            <SubmitButton block pendingLabel={t("common.saving")}>
              {t("zzp.offer.accept")}
            </SubmitButton>
          </form>
          <form
            action={async () => {
              const res = await run(() => declineOfferAction(s.id), { success: t("toast.offerDeclined") });
              if (res?.ok) setOpen(false);
            }}
          >
            <SubmitButton block variant="secondary" pendingLabel={t("common.saving")}>
              {t("zzp.offer.decline")}
            </SubmitButton>
          </form>
          <Button block variant="ghost" onClick={close}>
            {t("common.back")}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
