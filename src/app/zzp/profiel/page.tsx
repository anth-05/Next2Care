import Link from "next/link";
import { fmtDate } from "@/components/zzp/format";
import { Icon } from "@/components/zzp/icons";
import { DeletionControls, ProfileForm } from "@/components/zzp/ProfileForm";
import { getLocale, getT } from "@/i18n";
import { getZzpProfile } from "@/server/services";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t("zzp.profile.title")} · ${t("common.appName")}` };
}

/**
 * Own profile (B-DSR-1..3, B-DBA-6, B-PAGE-5): details + "Mijn uurtarief", functies read-only ("vraag
 * Next2Care"), checks shown only as dates, the zelfstandig-ondernemer text, data download, deletion request.
 */
export default async function ProfilePage() {
  const actor = await requireUser("zzp");
  const t = await getT();
  const locale = await getLocale();
  const p = await getZzpProfile(actor);
  const showBig = p.functions.includes("verpleegkundige") || Boolean(p.checks.bigCheckedAt);

  return (
    <div className="zwrap">
      <header className="zhead">
        <p className="eyebrow">{t("header.role.zzp")}</p>
        <h1>{t("zzp.profile.title")}</h1>
      </header>

      <section className="zpsec" aria-labelledby="p-details">
        <div className="zpsec__label">
          <h2 id="p-details">{t("zzp.profile.details")}</h2>
          {p.email ? (
            <p className="zpsec__meta">
              <span className="zpsec__k">{t("zzp.profile.email")}</span> {p.email}
              <br />
              {t("account.email.change")}
            </p>
          ) : null}
        </div>
        <div className="zpsec__body">
          <ProfileForm name={p.name} phone={p.phone} kvkNumber={p.kvkNumber} ownRateCents={p.ownRateCents} />
        </div>
      </section>

      <section className="zpsec" aria-labelledby="p-functions">
        <div className="zpsec__label">
          <h2 id="p-functions">{t("zzp.profile.functions")}</h2>
        </div>
        <div className="zpsec__body">
          {p.functions.length ? (
            <ul className="zfnlist">
              {p.functions.map((f) => (
                <li key={f}>{t(`function.${f}`)}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t("zzp.profile.functions.none")}</p>
          )}
          <p className="field__hint">{t("zzp.profile.functions.ask")}</p>
          <p className="field__hint">{t("zzp.profile.functions.hint")}</p>
        </div>
      </section>

      <section className="zpsec" aria-labelledby="p-checks">
        <div className="zpsec__label">
          <h2 id="p-checks">{t("zzp.profile.checks")}</h2>
        </div>
        <div className="zpsec__body">
          <dl className="zchecks">
            {showBig ? (
              <div>
                <dt>BIG</dt>
                <dd className={p.checks.bigCheckedAt ? "num" : "muted"}>
                  {p.checks.bigCheckedAt ? t("zzp.profile.checks.big", { date: fmtDate(p.checks.bigCheckedAt, locale) }) : t("zzp.profile.checks.none")}
                </dd>
              </div>
            ) : null}
            <div>
              <dt>VOG</dt>
              <dd className={p.checks.vogSeenAt ? "num" : "muted"}>
                {p.checks.vogSeenAt ? t("zzp.profile.checks.vog", { date: fmtDate(p.checks.vogSeenAt, locale) }) : t("zzp.profile.checks.none")}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="zpsec" aria-labelledby="p-avail">
        <div className="zpsec__label">
          <h2 id="p-avail">{t("zzp.avail.title")}</h2>
        </div>
        <div className="zpsec__body">
          <Link className="zrowlink" href="/zzp/beschikbaarheid">
            <Icon name="calendar" size={20} />
            <span>
              <strong>{t("zzp.home.availabilityLink")}</strong>
              <span className="zrowlink__sub">{t("zzp.home.availabilityLink.sub")}</span>
            </span>
            <Icon name="chevron-right" size={20} />
          </Link>
          <Link className="zrowlink" href="/account">
            <Icon name="user" size={20} />
            <span>
              <strong>{t("zzp.profile.account")}</strong>
            </span>
            <Icon name="chevron-right" size={20} />
          </Link>
        </div>
      </section>

      <section className="zpsec" aria-labelledby="p-onboarding">
        <div className="zpsec__label">
          <h2 id="p-onboarding">{t("onboarding.zzp.title")}</h2>
        </div>
        <div className="zpsec__body">
          <div className="zonboarding">
            <p>{t("onboarding.zzp.body1")}</p>
            <p>{t("onboarding.zzp.body2")}</p>
            <p>{t("onboarding.zzp.body3")}</p>
          </div>
        </div>
      </section>

      <section className="zpsec" aria-labelledby="p-data">
        <div className="zpsec__label">
          <h2 id="p-data">{t("zzp.profile.data.title")}</h2>
        </div>
        <div className="zpsec__body">
          <div className="zdata">
            {/* Route handler download: a plain link (no client-side fetch), so it also works without JS. */}
            <a className="btn btn--secondary" href="/api/me/export" download>
              <Icon name="download" size={20} />
              {t("zzp.profile.export")}
            </a>
            <p className="field__hint">{t("zzp.profile.export.hint")}</p>
          </div>
          <div className="zdata">
            <DeletionControls requestedAt={p.deletionRequestedAt} />
          </div>
        </div>
      </section>
    </div>
  );
}
