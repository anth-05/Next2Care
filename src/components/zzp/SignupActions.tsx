"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button, SubmitButton } from "@/components/ui";
import { signUpAction, withdrawSignupAction } from "@/app/zzp/actions";
import { ErrorLine } from "./ErrorLine";
import { fmtRate } from "./format";
import { useLocale, useT } from "./i18n";
import { useRunner } from "./useRunner";

export interface SignupActionsProps {
  shiftId: string;
  /** Own pending sign-up: show "Afmelden" instead of "Aanmelden". */
  pending: boolean;
  /** Rate stored with the pending sign-up. */
  pendingRateCents?: number | null;
  blockedReason?: "unavailable" | "overlap" | "big" | null;
  /** "Mijn uurtarief" from the profile (default for a sign-up). */
  ownRateCents: number | null;
  /** The opdracht's rate. */
  rateCents: number | null;
}

/**
 * "Aanmelden" (one tap, with the default rate) and, optionally, a different own rate (B-DBA-6).
 * Withdrawing is always possible and has no consequences (B-DBA-1); the toast offers undo.
 */
export function SignupActions({ shiftId, pending, pendingRateCents, blockedReason, ownRateCents, rateCents }: SignupActionsProps) {
  const t = useT();
  const locale = useLocale();
  const { run, submit, pending: submitting, message, fieldError } = useRunner();
  const [rateOpen, setRateOpen] = useState(false);
  const rateId = useId();
  const errId = useId();
  const reasonId = useId();

  if (pending) {
    return (
      <div className="zactions">
        <p className="zactions__note">
          {t("zzp.open.signedUp")}
          {pendingRateCents !== null && pendingRateCents !== undefined && pendingRateCents !== rateCents ? (
            <> {t("zzp.signup.withRate", { rate: fmtRate(pendingRateCents, locale) })}</>
          ) : null}
        </p>
        <form
          action={async () => {
            await run(() => withdrawSignupAction(shiftId), {
              success: t("toast.withdrawn"),
              undo: { label: t("common.undo"), run: () => signUpAction(shiftId) },
            });
          }}
        >
          <SubmitButton variant="secondary" pendingLabel={t("common.saving")}>
            {t("zzp.withdraw")}
          </SubmitButton>
        </form>
        <ErrorLine message={message} />
      </div>
    );
  }

  if (blockedReason) {
    const text = blockedReason === "unavailable" ? t("zzp.open.unavailable") : blockedReason === "overlap" ? t("zzp.open.overlap") : t("zzp.open.big");
    return (
      <div className="zactions">
        <Button variant="primary" disabled aria-describedby={reasonId}>
          {t("zzp.open.signupButton")}
        </Button>
        <p className="zactions__blocked" id={reasonId}>
          {text}
          {blockedReason === "unavailable" ? (
            <>
              {" "}
              <Link href="/zzp/beschikbaarheid">{t("zzp.open.unavailable.fix")}</Link>
            </>
          ) : null}
        </p>
      </div>
    );
  }

  const defaultRate = ownRateCents ?? rateCents;
  const usesOwn = ownRateCents !== null && ownRateCents !== rateCents;
  const rateError = fieldError("rate");
  return (
    <div className="zactions">
      {usesOwn ? <p className="zactions__note">{t("zzp.open.ownRateNote", { rate: fmtRate(ownRateCents, locale) })}</p> : null}
      {!rateOpen ? (
        <div className="zactions__row">
          <form
            action={async () => {
              await run(() => signUpAction(shiftId), {
                success: t("toast.signedUp"),
                undo: { label: t("common.undo"), run: () => withdrawSignupAction(shiftId) },
              });
            }}
          >
            <SubmitButton pendingLabel={t("common.saving")} aria-describedby={message ? errId : undefined}>
              {t("zzp.open.signupButton")}
            </SubmitButton>
          </form>
          <button type="button" className="zlinkbtn" aria-expanded={false} onClick={() => setRateOpen(true)}>
            {t("zzp.open.otherRate")}
          </button>
        </div>
      ) : (
        <form
          className="zrate-form"
          noValidate
          onSubmit={submit(async (fd) => {
            const res = await run(() => signUpAction(shiftId, fd), {
              success: t("toast.signedUp"),
              undo: { label: t("common.undo"), run: () => withdrawSignupAction(shiftId) },
            });
            if (res?.ok) setRateOpen(false);
          })}
        >
          <div className="field">
            <label className="field__label" htmlFor={rateId}>
              {t("zzp.open.rateLabel")}
            </label>
            <div className="zmoney">
              <span aria-hidden="true">€</span>
              <input
                id={rateId}
                name="rate"
                className="input"
                inputMode="decimal"
                autoComplete="off"
                defaultValue={defaultRate !== null ? (defaultRate / 100).toFixed(2).replace(".", locale === "nl" ? "," : ".") : ""}
                aria-invalid={rateError ? true : undefined}
                aria-describedby={rateError ? `${rateId}-err ${rateId}-hint` : `${rateId}-hint`}
              />
            </div>
            <p className="field__hint" id={`${rateId}-hint`}>
              {t("zzp.open.rateHint", { rate: fmtRate(rateCents, locale) })}
            </p>
            <ErrorLine message={rateError} id={`${rateId}-err`} />
          </div>
          <div className="zactions__row">
            <Button type="submit" pending={submitting} pendingLabel={t("common.saving")}>
              {t("zzp.open.signupWithRate")}
            </Button>
            <button type="button" className="zlinkbtn" aria-expanded={true} onClick={() => setRateOpen(false)}>
              {t("common.back")}
            </button>
          </div>
        </form>
      )}
      {!rateError ? <ErrorLine message={message} id={errId} /> : null}
    </div>
  );
}
