import Link from "next/link";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";
import { getT } from "@/i18n";
import { pickMessages } from "@/i18n/pick";
import { inspectToken } from "@/server/auth";

export const dynamic = "force-dynamic";

/** Accept an invite: choose a password and acknowledge the terms (B-PAGE-2). zzp'ers see B-PAGE-5. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getT();
  const info = await inspectToken("invite", token).catch(() => ({ valid: false as const }));
  if (!info.valid) {
    return (
      <div className="wrap panel-narrow">
        <div className="card stack">
          <h1>{t("invite.expired.title")}</h1>
          <p>{t("invite.expired.body")}</p>
          <Link className="btn btn--secondary" href="/login">
            {t("auth.backToLogin")}
          </Link>
        </div>
      </div>
    );
  }
  const intro =
    info.role === "planner" ? t("invite.intro.planner", { institution: info.institutionName ?? "" }) : info.role === "admin" ? t("invite.intro.admin") : t("invite.intro.zzp");
  const termsLabel = (
    <>
      {t("terms.checkbox")} (
      <Link href="/voorwaarden" target="_blank" rel="noopener">
        {t("terms.linkTerms")}
      </Link>
      ,{" "}
      <Link href="/privacy" target="_blank" rel="noopener">
        {t("terms.linkPrivacy")}
      </Link>
      )
    </>
  );
  return (
    <div className="auth">
      <section className="auth__panel">
        <p className="eyebrow" style={{ color: "var(--brand-muted)" }}>
          {t("common.appName")}
        </p>
        <h1>{t("invite.title")}</h1>
        <p>{intro}</p>
      </section>
      <section className="auth__form" aria-label={t("invite.title")}>
        <p>
          <strong>{t("invite.name")}:</strong> {info.name}
        </p>
        <SetPasswordForm
          type="invite"
          token={token}
          termsLabel={termsLabel}
          before={
            info.role === "zzp" ? (
              <div className="alert alert--info">
                <h2 style={{ fontSize: 16 }}>{t("onboarding.zzp.title")}</h2>
                <p>{t("onboarding.zzp.body1")}</p>
                <p>{t("onboarding.zzp.body2")}</p>
                <p style={{ margin: 0 }}>{t("onboarding.zzp.body3")}</p>
              </div>
            ) : null
          }
          labels={{
            password: t("invite.password"),
            passwordHint: t("invite.password.hint"),
            passwordRepeat: t("invite.passwordRepeat"),
            show: t("login.showPassword"),
            hide: t("login.hidePassword"),
            submit: t("invite.submit"),
            pending: t("common.saving"),
            messages: pickMessages(t, ["password.error.short", "password.error.common", "password.error.mismatch", "errors.password.tooLong", "terms.error.unchecked", "errors.token.invalid"]),
          }}
        />
      </section>
    </div>
  );
}
