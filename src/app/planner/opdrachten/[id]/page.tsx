import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelDialog } from "@/components/planner/CancelDialog";
import { amsterdamDate, amsterdamTime, dateChip, dayLong, dayShort, hoursLong, money } from "@/components/planner/format";
import { HoursCompare } from "@/components/planner/hours";
import { Icon } from "@/components/planner/icons";
import { StatusPill } from "@/components/planner/StatusPill";
import { PersonChips, srTimeRange } from "@/components/planner/strip";
import { LiveRefresh } from "@/components/shell";
import { Alert } from "@/components/ui";
import { getLocale, getT, type Translator } from "@/i18n";
import { CANCEL_REASONS_BY_ROLE, type Locale } from "@/lib/constants";
import { isAppError } from "@/server/errors";
import { amsterdamToUtc } from "@/server/rules";
import { getSettings, getShift, type ShiftDTO } from "@/server/services";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("shared.meta.title", { page: t("planner.detail.facts") }) };
}

interface Event {
  at: string;
  text: string;
}

/** History built from the opdracht's own timestamps (no audit-log access for planners). */
function timeline(s: ShiftDTO, t: Translator): Event[] {
  const ev: Event[] = [{ at: s.createdAt, text: t("planner.timeline.created") }];
  for (const x of s.signups) {
    ev.push({ at: x.at, text: t("planner.timeline.signup", { name: x.name || "—" }) });
    if (x.status === "withdrawn") ev.push({ at: x.at, text: t("planner.timeline.signupWithdrawn", { name: x.name || "—" }) });
    if (x.status === "declined") ev.push({ at: x.at, text: t("planner.timeline.signupDeclined", { name: x.name || "—" }) });
  }
  if (s.offer) ev.push({ at: s.offer.at, text: t("planner.timeline.offer", { name: s.offer.name }) });
  if (s.placement) ev.push({ at: s.placement.at, text: t("planner.timeline.placed", { name: s.placement.name }) });
  if (s.hours) {
    ev.push({ at: s.hours.submittedAt, text: t("planner.timeline.hoursSubmitted") });
    if (s.hours.decidedAt && s.hours.status !== "submitted") ev.push({ at: s.hours.decidedAt, text: t(s.hours.status === "approved" ? "planner.timeline.hoursApproved" : "planner.timeline.hoursReturned") });
    if (s.hours.invoicedAt) ev.push({ at: s.hours.invoicedAt, text: t("planner.timeline.invoiced") });
    if (s.hours.paidAt) ev.push({ at: s.hours.paidAt, text: t("planner.timeline.paid") });
  }
  if (s.cancel) ev.push({ at: s.cancel.at, text: t("planner.timeline.cancelledReason", { reason: t(`cancel.reason.${s.cancel.reasonCode}`) }) });
  return ev.sort((a, b) => a.at.localeCompare(b.at));
}

function when(iso: string, locale: Locale) {
  return `${dayShort(amsterdamDate(iso), locale)} ${amsterdamTime(iso)}`;
}

/** /planner/opdrachten/[id]: facts, status, who is coming, history, edit/copy/cancel. Planners never confirm placements. */
export default async function PlannerOpdrachtPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser("planner");
  const t = await getT();
  const locale = await getLocale();
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  let s: ShiftDTO;
  try {
    s = await getShift(actor, id);
  } catch (e) {
    if (isAppError(e) && (e.code === "not_found" || e.code === "forbidden")) notFound();
    throw e;
  }
  const settings = await getSettings(actor);

  const fn = t(`function.${s.function}`);
  const editable = s.status !== "cancelled" && !s.hours && !s.started;
  const pending = s.signups.filter((x) => x.status === "pending");
  const rate = s.placement?.agreedRateCents ?? s.rateCents;
  const startsInMs = amsterdamToUtc(s.date, s.start).getTime() - Date.now();
  const late = startsInMs > 0 && startsInMs < settings.freeCancelHours * 3_600_000 ? settings.freeCancelHours : null;
  const termsText = (locale === "en" ? settings.cancellationTermsEn : settings.cancellationTermsNl).replace(/\{hours\}/g, String(settings.freeCancelHours));
  const summary = `${fn}, ${s.departmentName} · ${dayShort(s.date, locale)} ${s.start}–${s.end}`;
  const events = timeline(s, t);

  return (
    <div className="wrap">
      <LiveRefresh />
      <Link href={`/planner?week=${s.date}`} className="backlink">
        <Icon name="arrowLeft" size={16} />
        {t("nav.planner.planning")}
      </Link>
      <header className="pagehead">
        <div>
          <p className="eyebrow">
            <span className="sr-only">{srTimeRange(t, locale, s)}</span>
            <span aria-hidden="true">{dayLong(s.date, locale)}</span>
          </p>
          <h1 className={s.status === "cancelled" ? "struck" : undefined}>
            {fn} · {s.departmentName}
          </h1>
          <p className="pagehead__pills">
            <StatusPill status={s.displayStatus} label={t(`status.${s.displayStatus}`)} />
            {s.urgent && (s.status === "open" || s.status === "offered") ? <StatusPill status="urgent" label={t("status.urgent")} /> : null}
          </p>
        </div>
        {s.hours?.status === "submitted" ? (
          <Link href="/planner/uren" className="btn btn--primary pagehead__primary">
            {t("planner.strip.checkHours")}
          </Link>
        ) : editable ? (
          <Link href={`/planner/opdrachten/${s.id}/bewerken`} className="btn btn--primary pagehead__primary">
            <Icon name="pencil" size={18} />
            {t("common.edit")}
          </Link>
        ) : null}
      </header>

      {s.cancel ? (
        <Alert kind="info">
          {t("planner.detail.cancelled", { date: dayShort(amsterdamDate(s.cancel.at), locale), reason: t(`cancel.reason.${s.cancel.reasonCode}`) })}
        </Alert>
      ) : null}

      <div className="detail">
        <div className="detail__main">
          <section aria-labelledby="facts-h" className="panel">
            <h2 id="facts-h">{t("planner.detail.facts")}</h2>
            <dl className="facts">
              <dt>{t("form.opdracht.date")}</dt>
              <dd>{dayLong(s.date, locale)}</dd>
              <dt>{t("planner.detail.time")}</dt>
              <dd className="mono">
                {s.start}–{s.end}
                {s.overnight ? (
                  <>
                    {" "}
                    <span className="nextday" aria-hidden="true">
                      {t("common.nextDay")}
                    </span>
                    <span className="sr-only">{srTimeRange(t, locale, s)}</span>
                  </>
                ) : null}
              </dd>
              <dt>{t("planner.detail.worked")}</dt>
              <dd className="mono">
                {hoursLong(s.workedMinutes, locale)} · {s.breakMin ? t("common.breakMin", { m: s.breakMin }) : t("common.noBreak")}
              </dd>
              <dt>{t("form.opdracht.function")}</dt>
              <dd>{fn}</dd>
              <dt>{t("form.opdracht.department")}</dt>
              <dd>{s.departmentName}</dd>
              <dt>{s.placement?.agreedRateCents ? t("planner.detail.agreedRate") : t("form.opdracht.rate")}</dt>
              <dd className="mono">{rate ? `${money(rate, locale)} ${t("common.perHour")}` : t("common.rateUnknown")}</dd>
              {s.notes ? (
                <>
                  <dt>{t("form.opdracht.notes")}</dt>
                  <dd>{s.notes}</dd>
                </>
              ) : null}
              {s.departmentInfo?.address ? (
                <>
                  <dt>{t("planner.detail.address")}</dt>
                  <dd>{s.departmentInfo.address}</dd>
                </>
              ) : null}
              {s.departmentInfo?.arrivalInfo ? (
                <>
                  <dt>{t("planner.detail.arrival")}</dt>
                  <dd>{s.departmentInfo.arrivalInfo}</dd>
                </>
              ) : null}
              {s.departmentInfo?.contactName || s.departmentInfo?.contactPhone ? (
                <>
                  <dt>{t("planner.detail.contact")}</dt>
                  <dd>
                    {s.departmentInfo.contactName} {s.departmentInfo.contactPhone ? <span className="mono">{s.departmentInfo.contactPhone}</span> : null}
                  </dd>
                </>
              ) : null}
            </dl>
          </section>

          <section aria-labelledby="timeline-h" className="panel">
            <h2 id="timeline-h">{t("planner.detail.timeline")}</h2>
            <ol className="timeline">
              {events.map((e, i) => (
                <li key={i}>
                  <time className="timeline__at" dateTime={e.at}>
                    {when(e.at, locale)}
                  </time>
                  <span>{e.text}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="detail__side">
          <section aria-labelledby="who-h" className="panel">
            <h2 id="who-h">{t("planner.detail.who")}</h2>
            {s.placement ? (
              <div className="who">
                <p className="who__name">{s.placement.name}</p>
                <PersonChips t={t} locale={locale} person={s.placement} fn={s.function} />
              </div>
            ) : s.status === "offered" ? (
              <p>{t("planner.strip.offeredTo")}</p>
            ) : s.status === "cancelled" ? (
              <p className="muted">{t("status.geannuleerd")}</p>
            ) : (
              <>
                <p>{pending.length ? t("planner.strip.signups", { count: pending.length }) : t("planner.strip.nobody")}</p>
                {pending.length ? (
                  <ul className="who-list">
                    {pending.map((x) => (
                      <li key={x.zzpProfileId}>
                        <span className="who__name">{x.name}</span>
                        <PersonChips t={t} locale={locale} person={x} fn={s.function} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="muted">{t("planner.detail.placementNote")}</p>
              </>
            )}
          </section>

          {s.hours ? (
            <section aria-labelledby="hours-h" className="panel">
              <h2 id="hours-h">{t("planner.detail.hours")}</h2>
              <HoursCompare s={s} t={t} locale={locale} />
              {s.hours.status === "submitted" ? (
                <p>
                  <Link href="/planner/uren" className="btn btn--secondary">
                    {t("planner.strip.checkHours")}
                  </Link>
                </p>
              ) : null}
              {s.hours.status === "returned" && s.hours.returnNote ? <p className="muted">{t("planner.hours.returnNote", { note: s.hours.returnNote })}</p> : null}
              {s.hours.decidedAt && s.hours.status !== "submitted" ? (
                <p className="muted">{t("planner.hours.decided", { status: t(`status.${s.hours.status === "approved" ? "urenAkkoord" : "teruggestuurd"}`), date: dateChip(s.hours.decidedAt, locale) })}</p>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="actions-h" className="panel">
            <h2 id="actions-h">{t("planner.detail.actions")}</h2>
            <div className="row-actions">
              {editable ? (
                <Link href={`/planner/opdrachten/${s.id}/bewerken`} className="btn btn--secondary">
                  <Icon name="pencil" size={18} />
                  {t("common.edit")}
                </Link>
              ) : null}
              <Link href={`/planner/opdrachten/nieuw?from=${s.id}`} className="btn btn--secondary">
                <Icon name="copy" size={18} />
                {t("form.opdracht.copy")}
              </Link>
              {s.canCancel ? (
                <CancelDialog
                  shiftId={s.id}
                  locale={locale}
                  reasons={CANCEL_REASONS_BY_ROLE.planner}
                  summary={summary}
                  termsText={termsText}
                  termsVersion={settings.termsVersion}
                  lateHours={late}
                />
              ) : null}
            </div>
            {!editable && s.status !== "cancelled" ? <p className="muted">{t(s.hours ? "form.opdracht.error.locked" : "errors.shift.started")}</p> : null}
            {!s.canCancel && s.status !== "cancelled" ? <p className="muted">{t("cancel.blocked.hours")}</p> : null}
          </section>
        </div>
      </div>
    </div>
  );
}
