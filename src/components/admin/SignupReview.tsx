"use client";

/**
 * Sign-up review row (ui-spec 3.5): name + functie codes, qualification chips, rate line, blocking line,
 * "Plaatsing bevestigen" (disabled with the reason in text when blocked: B-CHK-4, overlap, unavailable)
 * and "Niet plaatsen" with fixed reasons (no free text).
 */
import Link from "next/link";
import { translator } from "@/i18n/messages";
import { DECLINE_REASONS, type Locale } from "@/lib/constants";
import type { SignupDTO } from "@/server/services";
import { dateMedium, dateTime, money } from "./format";
import { ActionButton, ConfirmButton, RadioGroup } from "./forms";
import { Chip } from "./StatusPill";
import type { FormAction } from "./result";

export type Blocker = "function" | "unavailable" | "overlap" | "big" | "inactive" | "started" | null;

export function QualificationChips({ zzp, locale }: { zzp: Pick<SignupDTO, "adminChecks" | "bigCheckedAt" | "workedHereCount">; locale: Locale }) {
  const t = translator(locale);
  const c = zzp.adminChecks;
  return (
    <div className="adm-chips">
      {c?.big === "ok" ? <Chip icon="shield">{t("admin.signups.chip.bigOk", { date: zzp.bigCheckedAt ? dateMedium(zzp.bigCheckedAt, locale) : "" })}</Chip> : null}
      {c?.big === "restriction" ? <Chip problem>{t("admin.signups.chip.bigRestriction", { date: zzp.bigCheckedAt ? dateMedium(zzp.bigCheckedAt, locale) : "" })}</Chip> : null}
      {c?.big === "missing" ? <Chip problem>{t("admin.signups.chip.bigMissing")}</Chip> : null}
      {c?.big === "expired" ? <Chip problem>{t("admin.signups.chip.bigExpired")}</Chip> : null}
      {c ? c.vogSeenAt ? <Chip icon="check">{t("admin.signups.chip.vog", { date: dateMedium(c.vogSeenAt, locale) })}</Chip> : <Chip problem>{t("admin.signups.chip.vogMissing")}</Chip> : null}
      {c?.kvkCheckedAt ? <Chip icon="check">{t("admin.signups.chip.kvk")}</Chip> : null}
      {zzp.workedHereCount > 0 ? <Chip icon="history">{t("admin.signups.chip.workedHere", { count: zzp.workedHereCount })}</Chip> : <Chip icon="circle">{t("admin.signups.chip.firstTime")}</Chip>}
    </div>
  );
}

export function SignupReviewRow({
  locale,
  shiftId,
  shiftRateCents,
  signup,
  blocker,
  functionCodes,
  confirmAction,
  declineAction,
}: {
  locale: Locale;
  shiftId: string;
  shiftRateCents: number | null;
  signup: SignupDTO;
  blocker: Blocker;
  functionCodes: string[];
  confirmAction: FormAction;
  declineAction: FormAction;
}) {
  const t = translator(locale);
  const blockId = `block-${shiftId}-${signup.zzpProfileId}`;
  const rateNone = t("common.rateUnknown");
  const values = { shiftId, zzpProfileId: signup.zzpProfileId };
  return (
    <li className="adm-review">
      <div className="adm-review__head">
        <Link href={`/beheer/zzp/${signup.zzpProfileId}`} className="adm-review__name">
          {signup.name}
        </Link>
        <span className="adm-codes">
          {functionCodes.map((f) => (
            <abbr key={f} title={t(`function.${f}`)} className="adm-code">
              {t(`admin.function.code.${f}`)}
            </abbr>
          ))}
        </span>
      </div>
      <QualificationChips zzp={signup} locale={locale} />
      <p className="adm-review__line">
        <span className="mono">
          {t("admin.signups.ownRate", {
            rate: signup.rateCents !== null ? money(signup.rateCents, locale) : rateNone,
            opdrachtRate: shiftRateCents !== null ? money(shiftRateCents, locale) : rateNone,
          })}
        </span>
        <span aria-hidden="true"> · </span>
        <span>{t("admin.signups.at", { datetime: dateTime(signup.at, locale) })}</span>
      </p>
      {blocker ? (
        <p className="adm-blocker" id={blockId}>
          <span>{t(`admin.signups.blocked.${blocker}`)}</span>{" "}
          {blocker === "big" ? <Link href={`/beheer/zzp/${signup.zzpProfileId}#controles`}>{t("admin.signups.toProfile")}</Link> : null}
        </p>
      ) : null}
      <div className="adm-review__actions">
        <ActionButton
          action={confirmAction}
          values={values}
          label={t("admin.signups.confirm")}
          pendingLabel={t("common.saving")}
          variant="primary"
          size="md"
          disabled={Boolean(blocker)}
          describedBy={blocker ? blockId : undefined}
        />
        <ConfirmButton
          action={declineAction}
          values={values}
          trigger={t("admin.signups.decline")}
          triggerSize="md"
          title={t("admin.signups.decline.title")}
          body={<p>{signup.name}</p>}
          confirmLabel={t("admin.signups.decline")}
          confirmVariant="danger"
          backLabel={t("common.back")}
          pendingLabel={t("common.saving")}
        >
          <RadioGroup name="reasonCode" legend={t("admin.signups.decline.reason")} options={DECLINE_REASONS.map((r) => ({ value: r, label: t(`admin.signups.decline.reason.${r}`) }))} />
        </ConfirmButton>
      </div>
    </li>
  );
}
