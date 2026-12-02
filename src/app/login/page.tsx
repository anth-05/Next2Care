import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getT } from "@/i18n";
import { pickMessages } from "@/i18n/pick";
import { isDbConfigured } from "@/lib/db";
import { getCurrentUser, homeFor } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const actor = await getCurrentUser().catch(() => null);
  if (actor) redirect(homeFor(actor.role));
  const t = await getT();
  return (
    <div className="auth">
      <section className="auth__panel">
        <p className="eyebrow" style={{ color: "var(--brand-muted)" }}>
          {t("common.appName")}
        </p>
        <h1>{t("login.tagline")}</h1>
        <ol>
          <li>{t("login.point1")}</li>
          <li>{t("login.point2")}</li>
          <li>{t("login.point3")}</li>
        </ol>
      </section>
      <section className="auth__form" aria-labelledby="login-title">
        <h2 id="login-title">{t("login.title")}</h2>
        {!isDbConfigured() ? (
          <div className="alert alert--concept" role="status">
            {t("shell.dbMissing")}
          </div>
        ) : null}
        <LoginForm
          labels={{
            email: t("login.email"),
            password: t("login.password"),
            show: t("login.showPassword"),
            hide: t("login.hidePassword"),
            submit: t("login.submit"),
            pending: t("common.saving"),
            messages: pickMessages(t, ["login.error.invalid", "login.error.locked", "login.error.inactive", "login.error.emailEmpty", "login.error.passwordEmpty"]),
          }}
        />
        <details>
          <summary style={{ minHeight: 44, display: "flex", alignItems: "center", cursor: "pointer", color: "var(--accent)", fontWeight: 600 }}>{t("login.forgot")}</summary>
          <p className="muted">{t("login.forgot.help")}</p>
        </details>
        <p className="muted" style={{ fontSize: 14 }}>
          <Link href="/privacy">{t("footer.privacy")}</Link> · <Link href="/voorwaarden">{t("footer.terms")}</Link>
        </p>
      </section>
    </div>
  );
}
