import { getLocale, getT } from "@/i18n";
import { isDbConfigured } from "@/lib/db";
import { defaultSettings, readSettings, type AppSettings } from "@/server/services/settings";

export const dynamic = "force-dynamic";

/** Terms of use (B-PAGE-2): placeholder until the lawyer delivers (K1). Shows the current cancellation terms. */
export default async function TermsPage() {
  const t = await getT();
  const locale = await getLocale();
  let s: AppSettings = defaultSettings();
  if (isDbConfigured()) s = await readSettings().catch(() => defaultSettings());
  const cancel = (locale === "en" ? s.cancellationTermsEn : s.cancellationTermsNl).replace("{hours}", String(s.freeCancelHours));
  return (
    <div className="wrap">
      <article className="reading legal">
        <div className="alert alert--concept" role="note">
          {t("terms.page.concept")}: {t("terms.page.placeholder")}
        </div>
        <h1 style={{ marginTop: 24 }}>{t("terms.page.title")}</h1>
        <p className="muted">{t("cancel.terms.version", { version: s.termsVersion })}</p>
        <p>{t("terms.page.body")}</p>
        <h2 id="annuleren">{t("terms.page.cancellation")}</h2>
        <p>{cancel}</p>
        <p>{t("cancel.terms.client", { hours: s.freeCancelHours })}</p>
        <p>{t("terms.page.payment", { days: s.paymentTermDays })}</p>
        <h2 id="zelfstandig">{t("onboarding.zzp.title")}</h2>
        <p>{t("onboarding.zzp.body1")}</p>
        <p>{t("onboarding.zzp.body2")}</p>
        <p>{t("onboarding.zzp.body3")}</p>
      </article>
    </div>
  );
}
