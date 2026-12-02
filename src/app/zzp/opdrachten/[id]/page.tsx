import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/shell";
import { CancelPlacement } from "@/components/zzp/CancelPlacement";
import { fmtDate, fmtDateTime, fmtDayFull } from "@/components/zzp/format";
import { HoursAction } from "@/components/zzp/HoursAction";
import { Icon } from "@/components/zzp/icons";
import { OfferActions } from "@/components/zzp/OfferActions";
import { ShiftFacts } from "@/components/zzp/ShiftFacts";
import { SignupActions } from "@/components/zzp/SignupActions";
import { StatusPill } from "@/components/zzp/ZzpStrip";
import { getLocale, getT } from "@/i18n";
import { isAppError } from "@/server/errors";
import { getShift, getZzpProfile, listOpenForZzp, type ShiftDTO } from "@/server/services";
import { requireUser } from "@/server/session";
import { isLate, loadTerms } from "../../_lib/context";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t("zzp.detail.title")} · ${t("common.appName")}` };
}

/**
 * One opdracht for the zzp'er: all must-show facts, status, and the one action that fits the state
 * (aanmelden / afmelden, aanbod bekijken, uren indienen, annuleren). Target for meldingen and strip titles.
 */
export default async function ZzpShiftPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser("zzp");
  const t = await getT();
  const locale = await getLocale();
  const { id } = await params;
  let s: ShiftDTO;
  try {
    s = await getShift(actor, id);
  } catch (e) {
    if (isAppError(e) && (e.code === "not_found" || e.code === "validation")) notFound();
    throw e;
  }
  const [profile, terms] = await Promise.all([getZzpProfile(actor), loadTerms(actor, locale)]);
  const mine = s.placement !== null;
  const offeredToMe = s.status === "offered" && s.offer !== null && !s.offer.expired;
  let blockedReason: "unavailable" | "overlap" | "big" | null = null;
  if (s.status === "open" && s.mySignup?.status !== "pending") {
    blockedReason = (await listOpenForZzp(actor)).find((x) => x.id === s.id)?.blockedReason ?? null;
  }

  let action: ReactNode = null;
  if (s.status === "cancelled") {
    action = s.cancel ? <p>{t("zzp.home.cancelled.reason", { reason: t(`cancel.reason.${s.cancel.reasonCode}`) })}</p> : null;
  } else if (offeredToMe) {
    action = (
      <>
        <p className="num">{t("zzp.offer.validUntil", { datetime: fmtDateTime(s.offer!.expiresAt, locale) })}</p>
        <OfferActions s={s} termsText={terms.text} termsVersion={terms.version} />
      </>
    );
  } else if (mine && s.status === "placed") {
    action = (
      <div className="zactions">
        {s.started && (!s.hours || s.hours.status === "returned") ? <HoursAction s={s} /> : null}
        {!s.started ? <CancelPlacement s={s} termsText={terms.text} termsVersion={terms.version} late={isLate(s, terms.freeCancelHours)} freeCancelHours={terms.freeCancelHours} /> : null}
      </div>
    );
  } else if (s.status === "open" || s.mySignup?.status === "pending") {
    action = (
      <SignupActions
        shiftId={s.id}
        pending={s.mySignup?.status === "pending"}
        pendingRateCents={s.mySignup?.rateCents ?? null}
        blockedReason={blockedReason}
        ownRateCents={profile.ownRateCents}
        rateCents={s.rateCents}
      />
    );
  } else if (s.mySignup?.status === "declined") {
    action = <p>{t("errors.signup.declined")}</p>;
  } else {
    action = <p>{t("error.alreadyTaken")}</p>;
  }

  const h = s.hours;
  return (
    <div className="zwrap">
      <LiveRefresh />
      <Link className="zback" href={mine || s.mySignup || offeredToMe ? "/zzp" : "/zzp/open"}>
        <Icon name="chevron-left" size={20} />
        {mine || s.mySignup || offeredToMe ? t("zzp.back.mine") : t("zzp.back.open")}
      </Link>
      <header className="zhead">
        <p className="eyebrow num">{fmtDayFull(s.date, locale)}</p>
        <h1 className={s.status === "cancelled" ? "zstruck" : undefined}>
          {t(`function.${s.function}`)} · {s.institutionName}
        </h1>
        <div className="zstrip__status">
          <StatusPill status={s.displayStatus} locale={locale} />
          {s.urgent && (s.displayStatus === "open" || s.displayStatus === "aangemeld" || s.displayStatus === "aangeboden") ? <StatusPill status="urgent" locale={locale} /> : null}
        </div>
      </header>

      <div className="zdetail">
        <section className="zdetail__facts" aria-label={t("zzp.detail.title")}>
          <ShiftFacts s={s} locale={locale} />
          {h ? (
            <div className="zdetail__hours">
              <h2>{t("zzp.hours.title")}</h2>
              <p className="num">
                {h.start}–{h.end} · {h.breakMin ? t("common.breakMin", { m: h.breakMin }) : t("common.noBreak")}
              </p>
              <p className="muted">
                {h.paidAt
                  ? t("zzp.hours.paidOn", { date: fmtDate(h.paidAt, locale) })
                  : h.invoicedAt
                    ? t("zzp.hours.invoicedOn", { date: fmtDate(h.invoicedAt, locale) })
                    : t("zzp.hours.submittedOn", { date: fmtDate(h.submittedAt, locale) })}
              </p>
              {h.status === "returned" && h.returnNote ? (
                <div className="zreturn">
                  <p className="zreturn__title">{t("zzp.hours.returned.title")}</p>
                  <p>{h.returnNote}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
        <section className="zdetail__action" aria-label={t("zzp.detail.next")}>
          {action}
          {s.status !== "cancelled" && !h ? (
            <p className="zstrip__terms">
              {t("zzp.strip.cancelTerms", { hours: terms.freeCancelHours })} · <Link href="/voorwaarden#annuleren">{t("zzp.strip.termsLink")}</Link>
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
