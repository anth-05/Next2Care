import "@/styles/shared.css";
import type { Metadata } from "next";
import { logoutAction } from "@/app/actions/auth";
import { dateChip } from "@/components/planner/format";
import { Icon } from "@/components/planner/icons";
import { getLocale, getT } from "@/i18n";
import { getMe } from "@/server/services";
import { requireUser } from "@/server/session";
import { DeletionControls, LanguageForm, LogoutAllButton, NotifyForm, PasswordForm } from "./AccountForms";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("shared.meta.title", { page: t("account.title") }) };
}

function Section({ id, title, lead, children }: { id: string; title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section className="sh-section" aria-labelledby={id}>
      <div className="sh-section__label">
        <h2 id={id}>{title}</h2>
        {lead ? <p className="muted">{lead}</p> : null}
      </div>
      <div className="sh-section__body">{children}</div>
    </section>
  );
}

/** /account (all roles): details, password, language, notification mutes, sessions, own data. */
export default async function AccountPage() {
  const actor = await requireUser();
  const t = await getT();
  const locale = await getLocale();
  const me = await getMe(actor);
  const roleLabel =
    me.role === "admin" ? t("header.role.admin") : me.role === "planner" ? t("header.role.planner", { institution: me.institutionName ?? "" }) : t("header.role.zzp");

  return (
    <div className="wrap sh-account">
      <header className="sh-head">
        <div>
          <h1>{t("account.title")}</h1>
          <p className="muted">{t("shared.account.lead")}</p>
        </div>
      </header>

      <Section id="acc-details" title={t("account.details")}>
        <dl className="facts">
          <dt>{t("shared.account.name")}</dt>
          <dd>{me.name}</dd>
          <dt>{t("shared.account.email")}</dt>
          <dd>{me.email}</dd>
          <dt>{t("shared.account.role")}</dt>
          <dd>{roleLabel}</dd>
        </dl>
        <p className="muted sh-note">{t("account.email.change")}</p>
      </Section>

      <Section id="acc-password" title={t("account.password.title")}>
        <PasswordForm locale={locale} />
      </Section>

      <Section id="acc-lang" title={t("account.lang.title")}>
        <LanguageForm locale={locale} />
      </Section>

      <Section id="acc-notify" title={t("account.notify.title")} lead={t("account.notify.lead")}>
        <NotifyForm locale={locale} groups={me.mutableGroups} muted={me.notifyPrefs.muted} />
        <p className="muted sh-note">{me.role === "zzp" ? t("account.notify.locked") : t("shared.account.notify.always")}</p>
      </Section>

      <Section id="acc-sessions" title={t("shared.account.sessions.title")} lead={t("shared.account.logoutAll.hint")}>
        <div className="row-actions">
          <form action={logoutAction}>
            <button type="submit" className="btn btn--secondary">
              {t("header.logout")}
            </button>
          </form>
          <LogoutAllButton locale={locale} />
        </div>
      </Section>

      {me.role !== "admin" ? (
        <Section id="acc-data" title={t("shared.account.data.title")}>
          <div className="sh-form">
            <div>
              <a href="/api/me/export" className="btn btn--secondary" download>
                <Icon name="download" size={18} />
                {t("shared.account.export")}
              </a>
              <p className="muted sh-note">{t("shared.account.export.hint")}</p>
            </div>
            <DeletionControls
              locale={locale}
              requestedLabel={me.deletionRequestedAt ? t("shared.account.delete.pending", { date: dateChip(me.deletionRequestedAt, locale) }) : null}
            />
          </div>
        </Section>
      ) : (
        <Section id="acc-data" title={t("shared.account.data.title")}>
          <p className="muted">{t("shared.account.admin.noDelete")}</p>
        </Section>
      )}
    </div>
  );
}
