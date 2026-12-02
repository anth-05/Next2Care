import Link from "next/link";
import { notFound } from "next/navigation";
import { srTimeRange, thresholdLabel } from "@/components/admin/AdminStrip";
import { auditLabel } from "@/components/admin/audit";
import { dateTime, dayLong, hoursLong, money } from "@/components/admin/format";
import { ActionButton, ConfirmButton } from "@/components/admin/forms";
import { HoursActions } from "@/components/admin/HoursActions";
import { Icon } from "@/components/admin/Icon";
import { CancelOpdracht, OfferPanel } from "@/components/admin/OfferPanel";
import { PageHead, Section } from "@/components/admin/PageHead";
import { QualificationChips, SignupReviewRow, type Blocker } from "@/components/admin/SignupReview";
import { StatusPill } from "@/components/admin/StatusPill";
import { LiveRefresh } from "@/components/shell";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { isAppError, type ShiftDTO } from "@/server";
import { getSettings, getShift, listAuditLog, listOfferCandidates, listSignupBlockers, listZzps } from "@/server/services";
import { getConfig } from "@/server/config";
import { requireUser } from "@/server/session";
import { adminTitle, isId, sp } from "../../_lib/meta";
import { approveHoursAction, returnHoursAction } from "../../uren/actions";
import { cancelOpdrachtAction, confirmPlacementAction, declineSignupAction, offerAction, unplaceAction, withdrawOfferAction } from "../actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.detail.title");

/** /beheer/opdrachten/[id]: facts, timeline, sign-ups, offer ("Aanbieden aan…"), hours, cancel. */
export default async function AdminOpdrachtDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const { id } = await params;
  const q = sp(await searchParams, "q");
  if (!isId(id)) notFound();
  let s: ShiftDTO;
  try {
    s = await getShift(actor, id);
  } catch (e) {
    if (isAppError(e) && (e.code === "not_found" || e.code === "forbidden")) notFound();
    throw e;
  }
  const cfg = getConfig();
  const canOffer = s.status === "open" && !s.started;
  const pending = s.signups.filter((x) => x.status === "pending");
  const [log, settings, candidates, blockers, zzps] = await Promise.all([
    listAuditLog(actor, { entityId: s.id, pageSize: 50 }),
    getSettings(actor),
    canOffer ? listOfferCandidates(actor, s.id, { q }) : Promise.resolve([]),
    pending.length && s.status === "open" ? listSignupBlockers(actor, [s.id]) : Promise.resolve({} as Record<string, Record<string, Blocker>>),
    pending.length ? listZzps(actor) : Promise.resolve([]),
  ]);
  const fnMap = new Map(zzps.map((z) => [z.id, z.functions as string[]]));
  const rate = s.placement?.agreedRateCents ?? s.offer?.rateCents ?? s.rateCents;
  const terms = (locale === "en" ? settings.cancellationTermsEn : settings.cancellationTermsNl).replace(/\{hours\}/g, String(settings.freeCancelHours));
  const editable = s.status !== "cancelled" && !s.hours && !s.started;
  const urgentShown = s.urgent && ["open", "aangemeld", "aangeboden"].includes(s.displayStatus);

  return (
    <div className="adm-page">
      <LiveRefresh />
      <PageHead
        back={{ href: "/beheer/opdrachten", label: t("admin.opdrachten.title") }}
        eyebrow={`${s.institutionName} · ${s.departmentName}`}
        title={dayLong(s.date, locale)}
        actions={
          editable ? (
            <Link href={`/beheer/opdrachten/${s.id}/bewerken`} className="btn btn--secondary">
              {t("common.edit")}
            </Link>
          ) : null
        }
      />

      <div className="adm-detail">
        <div className="adm-detail__main">
          <Section id="feiten" title={t("planner.detail.facts")}>
            <dl className="adm-facts" style={{ "--st": `var(--st-${s.displayStatus})` } as React.CSSProperties}>
              <div>
                <dt>{t("admin.detail.status")}</dt>
                <dd className="adm-pills">
                  <StatusPill status={s.displayStatus} label={t(`status.${s.displayStatus}`)} />
                  {urgentShown ? <StatusPill status="urgent" label={t("status.urgent")} /> : null}
                </dd>
              </div>
              <div>
                <dt>{t("admin.detail.time")}</dt>
                <dd className="mono">
                  <span aria-hidden="true">
                    {s.start}–{s.end}
                    {s.overnight ? ` (${t("common.nextDay")})` : ""} · {hoursLong(s.workedMinutes, locale)} · {s.breakMin ? t("common.breakMin", { m: s.breakMin }) : t("common.noBreak")}
                  </span>
                  <span className="sr-only">
                    {srTimeRange(s, locale)}, {hoursLong(s.workedMinutes, locale)}
                  </span>
                </dd>
              </div>
              <div>
                <dt>{t("form.opdracht.function")}</dt>
                <dd>{t(`function.${s.function}`)}</dd>
              </div>
              <div>
                <dt>{t("form.opdracht.rate")}</dt>
                <dd>
                  <span className="mono">{rate !== null ? `${money(rate, locale)} ${t("common.perHour")}` : t("common.rateUnknown")}</span>
                  {s.placement && s.rateCents !== null && s.placement.agreedRateCents !== s.rateCents ? (
                    <span className="muted"> · {t("admin.detail.postedRate", { rate: money(s.rateCents, locale) })}</span>
                  ) : null}
                  {s.rateWarning ? (
                    <p className="adm-ratewarning">
                      <Icon name="triangle-alert" size={16} /> {t("form.opdracht.rateWarning", { threshold: thresholdLabel(cfg.presumptionRateThresholdCents, locale) })}
                    </p>
                  ) : null}
                </dd>
              </div>
              {s.departmentInfo ? (
                <>
                  <div>
                    <dt>{t("admin.inst.dept.address")}</dt>
                    <dd>{s.departmentInfo.address || <span className="adm-warn-text">{t("admin.inst.dept.incomplete")}</span>}</dd>
                  </div>
                  {s.departmentInfo.arrivalInfo ? (
                    <div>
                      <dt>{t("admin.inst.dept.arrival")}</dt>
                      <dd>{s.departmentInfo.arrivalInfo}</dd>
                    </div>
                  ) : null}
                  {s.departmentInfo.contactName ? (
                    <div>
                      <dt>{t("admin.inst.dept.contactName")}</dt>
                      <dd>
                        {s.departmentInfo.contactName}
                        {s.departmentInfo.contactPhone ? (
                          <>
                            {", "}
                            <a href={`tel:${s.departmentInfo.contactPhone.replace(/\s/g, "")}`}>{s.departmentInfo.contactPhone}</a>
                          </>
                        ) : null}
                      </dd>
                    </div>
                  ) : null}
                </>
              ) : null}
              {s.notes ? (
                <div>
                  <dt>{t("form.opdracht.notes")}</dt>
                  <dd>{s.notes}</dd>
                </div>
              ) : null}
              {s.cancel ? (
                <div>
                  <dt>{t("cancel.reason")}</dt>
                  <dd>
                    {t(`cancel.reason.${s.cancel.reasonCode}`)} · <time dateTime={s.cancel.at}>{dateTime(s.cancel.at, locale)}</time>
                  </dd>
                </div>
              ) : null}
            </dl>
          </Section>

          {s.hours ? (
            <Section id="uren" title={t("admin.hours.title")}>
              <p className="mono">
                {s.hours.start}–{s.hours.end} · {hoursLong(s.hours.workedMinutes, locale)} · {s.hours.breakMin ? t("common.breakMin", { m: s.hours.breakMin }) : t("common.noBreak")}
              </p>
              <p className="muted">
                {t("planner.hours.planned")}: <span className="mono">{s.start}–{s.end}</span> · {t("planner.hours.submitted")}: <time dateTime={s.hours.submittedAt}>{dateTime(s.hours.submittedAt, locale)}</time>
              </p>
              {s.hours.returnNote ? <p className="adm-note">{s.hours.returnNote}</p> : null}
              {s.hours.invoicedAt ? <p>{t("zzp.hours.invoicedOn", { date: dateTime(s.hours.invoicedAt, locale) })}</p> : null}
              {s.hours.paidAt ? <p>{t("zzp.hours.paidOn", { date: dateTime(s.hours.paidAt, locale) })}</p> : null}
              {s.hours.status === "submitted" ? <HoursActions locale={locale} shiftId={s.id} approveAction={approveHoursAction} returnAction={returnHoursAction} /> : null}
            </Section>
          ) : null}

          <Section id="verloop" title={t("planner.detail.timeline")}>
            {log.items.length ? (
              <ol className="adm-timeline">
                {log.items.map((e) => (
                  <li key={e.id}>
                    <time dateTime={e.at} className="mono">
                      {dateTime(e.at, locale)}
                    </time>
                    <span>
                      {auditLabel(t, e.action)}
                      <span className="muted"> · {e.actorName ?? t(e.actorRole ? `admin.log.role.${e.actorRole}` : "admin.log.system")}</span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title={t("admin.detail.timeline.empty")} />
            )}
          </Section>
        </div>

        <div className="adm-detail__side">
          {s.placement ? (
            <Section id="geplaatst" title={t("planner.detail.who")}>
              <p className="adm-person">
                <Link href={`/beheer/zzp/${s.placement.zzpProfileId}`}>{s.placement.name}</Link>
              </p>
              <QualificationChips zzp={s.placement} locale={locale} />
              <p className="muted">
                {t("admin.detail.placedAt", { datetime: dateTime(s.placement.at, locale) })}
                {s.placement.termsVersion ? ` · ${t("cancel.terms.version", { version: s.placement.termsVersion })}` : ""}
              </p>
              {!s.hours ? (
                <ConfirmButton
                  action={unplaceAction}
                  values={{ shiftId: s.id }}
                  trigger={t("admin.detail.unplace")}
                  title={t("admin.detail.unplace")}
                  body={<p>{t("admin.detail.unplace.confirm", { name: s.placement.name })}</p>}
                  confirmLabel={t("admin.detail.unplace")}
                  backLabel={t("common.back")}
                  pendingLabel={t("common.saving")}
                />
              ) : null}
            </Section>
          ) : null}

          {s.offer ? (
            <Section id="aanbod" title={t("status.aangeboden")}>
              <p className="adm-person">
                <Link href={`/beheer/zzp/${s.offer.zzpProfileId}`}>{s.offer.name}</Link>
              </p>
              <p className="muted">
                {t("admin.detail.offer.validFor")}{" "}
                <time dateTime={s.offer.expiresAt} className="mono">
                  {dateTime(s.offer.expiresAt, locale)}
                </time>
                {s.offer.rateCents !== null ? (
                  <>
                    {" · "}
                    <span className="mono">
                      {money(s.offer.rateCents, locale)} {t("common.perHour")}
                    </span>
                  </>
                ) : null}
              </p>
              <p>{t("admin.detail.offer.waiting", { name: s.offer.name })}</p>
              <ActionButton action={withdrawOfferAction} values={{ shiftId: s.id }} label={t("admin.detail.offer.withdraw")} pendingLabel={t("common.saving")} />
            </Section>
          ) : null}

          <Section id="aanmeldingen" title={t("admin.detail.signups")}>
            {pending.length && s.status === "open" ? (
              <ul className="adm-review-list">
                {pending.map((x) => (
                  <SignupReviewRow
                    key={x.zzpProfileId}
                    locale={locale}
                    shiftId={s.id}
                    shiftRateCents={s.rateCents}
                    signup={x}
                    blocker={(blockers[s.id]?.[x.zzpProfileId] ?? null) as Blocker}
                    functionCodes={fnMap.get(x.zzpProfileId) ?? []}
                    confirmAction={confirmPlacementAction}
                    declineAction={declineSignupAction}
                  />
                ))}
              </ul>
            ) : (
              <p className="muted">{pending.length ? t("admin.detail.signups.waiting", { count: pending.length }) : t("admin.detail.signups.none")}</p>
            )}
            {s.signups.some((x) => x.status !== "pending") ? (
              <ul className="adm-plainlist">
                {s.signups
                  .filter((x) => x.status !== "pending")
                  .map((x) => (
                    <li key={x.zzpProfileId}>
                      {x.name} <span className="muted">· {t(`admin.signup.status.${x.status}`)}</span>
                    </li>
                  ))}
              </ul>
            ) : null}
          </Section>

          {canOffer ? (
            <Section id="aanbieden" title={t("admin.detail.offer")}>
              <p className="muted">{t("admin.detail.offer.lead")}</p>
              <form method="get" action={`/beheer/opdrachten/${s.id}#aanbieden`} className="adm-search" role="search">
                <label htmlFor="offer-q" className="field__label">
                  {t("admin.detail.offer.search")}
                </label>
                <div className="adm-search__row">
                  <input id="offer-q" name="q" type="search" className="input" defaultValue={q ?? ""} autoComplete="off" />
                  <button type="submit" className="btn btn--secondary">
                    {t("admin.search")}
                  </button>
                </div>
              </form>
              {candidates.length ? (
                <OfferPanel locale={locale} shiftId={s.id} candidates={candidates} action={offerAction} defaultHours={cfg.offerTtlHours} />
              ) : (
                <EmptyState title={q ? t("admin.detail.offer.noMatch") : t("admin.zzp.empty")} />
              )}
            </Section>
          ) : null}

          {s.canCancel ? (
            <Section id="annuleren" title={t("cancel.confirm")}>
              <CancelOpdracht
                locale={locale}
                id={s.id}
                summary={`${dayLong(s.date, locale)}, ${s.start}–${s.end} · ${s.institutionName} · ${s.departmentName}`}
                termsText={terms}
                termsVersion={settings.termsVersion}
                action={cancelOpdrachtAction}
              />
            </Section>
          ) : s.status !== "cancelled" ? (
            <p className="muted">{t("cancel.blocked.hours")}</p>
          ) : null}
          <p className="muted adm-small">
            {t("admin.detail.created", { datetime: dateTime(s.createdAt, locale) })} · {t("admin.detail.updated", { datetime: dateTime(s.updatedAt, locale) })}
          </p>
        </div>
      </div>
    </div>
  );
}
