import Link from "next/link";
import { LiveRefresh } from "@/components/shell";
import { CancelPlacement } from "@/components/zzp/CancelPlacement";
import { fmtDateTime, firstName } from "@/components/zzp/format";
import { HoursAction } from "@/components/zzp/HoursAction";
import { Icon } from "@/components/zzp/icons";
import { OfferActions } from "@/components/zzp/OfferActions";
import { ShiftFacts } from "@/components/zzp/ShiftFacts";
import { SignupActions } from "@/components/zzp/SignupActions";
import { DayGroup, groupByDate, ZzpStrip } from "@/components/zzp/ZzpStrip";
import { getLocale, getT } from "@/i18n";
import { getZzpProfile, listMyOpdrachten } from "@/server/services";
import { requireUser } from "@/server/session";
import { hasEnded, isLate, loadTerms, today as todayStr } from "./_lib/context";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t("nav.zzp.mine")} · ${t("common.appName")}` };
}

/**
 * "Mijn opdrachten" (ui-spec 4.4): next opdracht first (address, Route, arrival contact), offers,
 * hours to submit, upcoming placements per day, pending sign-ups, cancelled with reason.
 */
export default async function ZzpHome() {
  const actor = await requireUser("zzp");
  const t = await getT();
  const locale = await getLocale();
  const [items, profile, terms] = await Promise.all([listMyOpdrachten(actor, { scope: "upcoming" }), getZzpProfile(actor), loadTerms(actor, locale)]);
  const today = todayStr();

  const placed = items.filter((s) => s.status === "placed" && s.placement);
  const notEnded = placed.filter((s) => !hasEnded(s));
  const next = notEnded[0] ?? null;
  const upcoming = notEnded.slice(1);
  const hoursTodo = placed.filter((s) => s.started && (!s.hours || s.hours.status === "returned") && (hasEnded(s) || s.hours?.status === "returned") && s.id !== next?.id);
  const offers = items.filter((s) => s.status === "offered" && s.offer && !s.offer.expired);
  const pending = items.filter((s) => s.mySignup?.status === "pending" && (s.status === "open" || s.status === "offered") && !(s.offer && s.status === "offered"));
  const cancelled = items.filter((s) => s.status === "cancelled");

  const cancelFor = (s: (typeof items)[number]) =>
    !s.started ? <CancelPlacement s={s} termsText={terms.text} termsVersion={terms.version} late={isLate(s, terms.freeCancelHours)} freeCancelHours={terms.freeCancelHours} /> : null;

  return (
    <div className="zwrap">
      <LiveRefresh />
      <header className="zhead">
        <p className="eyebrow">{t("header.role.zzp")}</p>
        <h1>{t("zzp.home.title", { firstName: firstName(profile.name || actor.name) })}</h1>
      </header>

      {/* 1. Vandaag / Eerstvolgende: always shown (empty state lives here) */}
      <section className="zsection" aria-labelledby="sec-next">
        <h2 id="sec-next" className="zsection__title">
          {next && next.date === today ? t("zzp.home.today") : t("zzp.home.next")}
        </h2>
        {next ? (
          <ZzpStrip
            s={next}
            locale={locale}
            big
            showDate
            href={`/zzp/opdrachten/${next.id}`}
            freeCancelHours={terms.freeCancelHours}
            showTerms={!next.started}
            arrival={<ShiftFacts s={next} locale={locale} compact />}
            actions={
              next.started && (!next.hours || next.hours.status === "returned") ? (
                <HoursAction s={next} />
              ) : (
                cancelFor(next)
              )
            }
          />
        ) : (
          <div className="zempty">
            <p>{t("zzp.home.empty")}</p>
            <Link className="btn btn--primary" href="/zzp/open">
              {t("zzp.home.empty.action")}
            </Link>
          </div>
        )}
      </section>

      {offers.length ? (
        <section className="zsection" aria-labelledby="sec-offers">
          <h2 id="sec-offers" className="zsection__title">
            {t("zzp.home.offers")} <span className="zcount num">{offers.length}</span>
          </h2>
          <p className="zsection__lead">{t("zzp.home.offers.intro")}</p>
          <div className="zlist">
            {offers.map((s) => (
              <ZzpStrip
                key={s.id}
                s={s}
                locale={locale}
                showDate
                href={`/zzp/opdrachten/${s.id}`}
                freeCancelHours={terms.freeCancelHours}
                showTerms
                notes={<p className="num">{t("zzp.offer.validUntil", { datetime: fmtDateTime(s.offer!.expiresAt, locale) })}</p>}
                actions={<OfferActions s={s} termsText={terms.text} termsVersion={terms.version} />}
              />
            ))}
          </div>
        </section>
      ) : null}

      {hoursTodo.length ? (
        <section className="zsection" aria-labelledby="sec-hours">
          <h2 id="sec-hours" className="zsection__title">
            {t("zzp.home.hoursTodo")} <span className="zcount num">{hoursTodo.length}</span>
          </h2>
          <p className="zsection__lead">{t("zzp.home.hoursTodo.intro")}</p>
          <div className="zlist">
            {hoursTodo.map((s) => (
              <ZzpStrip
                key={s.id}
                s={s}
                locale={locale}
                showDate
                href={`/zzp/opdrachten/${s.id}`}
                notes={s.hours?.status === "returned" && s.hours.returnNote ? <p className="zreturn-inline">{t("zzp.hours.returned.title")}: {s.hours.returnNote}</p> : null}
                actions={<HoursAction s={s} />}
              />
            ))}
          </div>
        </section>
      ) : null}

      {upcoming.length ? (
        <section className="zsection" aria-labelledby="sec-upcoming">
          <h2 id="sec-upcoming" className="zsection__title">
            {t("zzp.home.upcoming")}
          </h2>
          <div className="zdays">
            {groupByDate(upcoming).map(([date, list]) => (
              <DayGroup key={date} date={date} today={today} locale={locale}>
                {list.map((s) => (
                  <ZzpStrip
                    key={s.id}
                    s={s}
                    locale={locale}
                    headingLevel={4}
                    href={`/zzp/opdrachten/${s.id}`}
                    freeCancelHours={terms.freeCancelHours}
                    showTerms
                    actions={cancelFor(s)}
                  />
                ))}
              </DayGroup>
            ))}
          </div>
        </section>
      ) : null}

      {pending.length ? (
        <section className="zsection" aria-labelledby="sec-pending">
          <h2 id="sec-pending" className="zsection__title">
            {t("zzp.home.pending")}
          </h2>
          <p className="zsection__lead">{t("zzp.home.pending.note")}</p>
          <div className="zlist">
            {pending.map((s) => (
              <ZzpStrip
                key={s.id}
                s={s}
                locale={locale}
                showDate
                href={`/zzp/opdrachten/${s.id}`}
                freeCancelHours={terms.freeCancelHours}
                showTerms
                actions={<SignupActions shiftId={s.id} pending pendingRateCents={s.mySignup?.rateCents ?? null} ownRateCents={profile.ownRateCents} rateCents={s.rateCents} />}
              />
            ))}
          </div>
        </section>
      ) : null}

      {cancelled.length ? (
        <section className="zsection" aria-labelledby="sec-cancelled">
          <h2 id="sec-cancelled" className="zsection__title">
            {t("zzp.home.cancelled")}
          </h2>
          <div className="zlist">
            {cancelled.map((s) => (
              <ZzpStrip
                key={s.id}
                s={s}
                locale={locale}
                showDate
                muted
                href={`/zzp/opdrachten/${s.id}`}
                notes={s.cancel ? <p>{t("zzp.home.cancelled.reason", { reason: t(`cancel.reason.${s.cancel.reasonCode}`) })}</p> : null}
              />
            ))}
          </div>
        </section>
      ) : null}

      <Link className="zrowlink" href="/zzp/beschikbaarheid">
        <Icon name="calendar" size={20} />
        <span>
          <strong>{t("zzp.home.availabilityLink")}</strong>
          <span className="zrowlink__sub">{t("zzp.home.availabilityLink.sub")}</span>
        </span>
        <Icon name="chevron-right" size={20} />
      </Link>
    </div>
  );
}
