import Link from "next/link";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";
import { getT } from "@/i18n";
import { pickMessages } from "@/i18n/pick";
import { inspectToken } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getT();
  const info = await inspectToken("reset", token).catch(() => ({ valid: false as const }));
  if (!info.valid) {
    return (
      <div className="wrap panel-narrow">
        <div className="card stack">
          <h1>{t("invite.expired.title")}</h1>
          <p>{t("reset.expired.body")}</p>
          <Link className="btn btn--secondary" href="/login">
            {t("auth.backToLogin")}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="wrap panel-narrow">
      <div className="card stack">
        <h1>{t("reset.title")}</h1>
        <SetPasswordForm
          type="reset"
          token={token}
          labels={{
            password: t("account.password.new"),
            passwordHint: t("invite.password.hint"),
            passwordRepeat: t("invite.passwordRepeat"),
            show: t("login.showPassword"),
            hide: t("login.hidePassword"),
            submit: t("reset.submit"),
            pending: t("common.saving"),
            messages: pickMessages(t, ["password.error.short", "password.error.common", "password.error.mismatch", "errors.password.tooLong", "errors.token.invalid"]),
          }}
        />
      </div>
    </div>
  );
}
