import Link from "next/link";
import { AccountActions, InviteForm } from "@/components/admin/AccountForms";
import { dateMedium } from "@/components/admin/format";
import { PageHead, Section } from "@/components/admin/PageHead";
import { href } from "@/components/admin/WeekBar";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { ROLES, type Role } from "@/lib/constants";
import { listInstitutions, listUsers } from "@/server/services";
import { requireUser } from "@/server/session";
import { adminTitle, isId, sp } from "../_lib/meta";
import { deactivateAction, inviteAction, reactivateAction, reissueInviteAction, resetLinkAction } from "./actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.accounts.title");

const TABS = ["active", "invited", "inactive"] as const;

/** /beheer/accounts: Actief / Uitgenodigd / Gedeactiveerd, invite with one-time link, reset links, (de)activate. */
export default async function AccountsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const tabRaw = sp(params, "tab");
  const tab = (TABS as readonly string[]).includes(tabRaw ?? "") ? (tabRaw as (typeof TABS)[number]) : "active";
  const q = sp(params, "q");
  const roleRaw = sp(params, "role");
  const role = (ROLES as readonly string[]).includes(roleRaw ?? "") ? (roleRaw as Role) : undefined;
  const inviteRaw = sp(params, "invite");
  const inviteRole = inviteRaw === "zzp" || inviteRaw === "admin" ? inviteRaw : "planner";
  const inst = sp(params, "inst");
  const [users, institutions] = await Promise.all([listUsers(actor, { tab, q, role }), listInstitutions(actor)]);

  return (
    <div className="adm-page">
      <PageHead
        title={t("admin.accounts.title")}
        lead={t("admin.accounts.lead")}
        actions={
          <a href="#uitnodigen" className="btn btn--primary adm-only-phone">
            {t("admin.accounts.invite")}
          </a>
        }
      />
      <div className="adm-split adm-split--list">
        <div className="adm-split__main">
          <nav className="adm-segmented-nav" aria-label={t("admin.accounts.tabs")}>
            {TABS.map((k) => (
              <Link key={k} href={href("/beheer/accounts", { tab: k, q, role })} aria-current={k === tab ? "page" : undefined}>
                {t(`admin.accounts.tab.${k}`)}
              </Link>
            ))}
          </nav>
          <form method="get" action="/beheer/accounts" className="adm-filters" role="search">
            <input type="hidden" name="tab" value={tab} />
            <div className="field">
              <label className="field__label" htmlFor="aq">
                {t("admin.accounts.search")}
              </label>
              <input id="aq" name="q" type="search" className="input" defaultValue={q ?? ""} autoComplete="off" />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="arole">
                {t("admin.accounts.invite.role")}
              </label>
              <select id="arole" name="role" className="select" defaultValue={role ?? ""}>
                <option value="">{t("admin.opdrachten.filter.all")}</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`admin.role.${r}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="adm-filters__buttons">
              <button type="submit" className="btn btn--secondary">
                {t("admin.filter.apply")}
              </button>
            </div>
          </form>

          {users.length ? (
            <ul className="adm-accounts">
              {users.map((u) => (
                <li key={u.id} className="adm-account">
                  <div className="adm-account__info">
                    <p className="adm-account__name">
                      {u.zzpProfileId ? <Link href={`/beheer/zzp/${u.zzpProfileId}`}>{u.name}</Link> : u.name}
                      <span className="adm-rolechip">{t(`admin.role.${u.role}`)}</span>
                    </p>
                    <p className="muted adm-small">
                      {u.email}
                      {u.institutionName ? (
                        <>
                          {" · "}
                          {u.institutionId ? <Link href={`/beheer/instellingen/${u.institutionId}`}>{u.institutionName}</Link> : u.institutionName}
                        </>
                      ) : null}
                      {" · "}
                      {u.lastLoginAt ? t("admin.accounts.lastLogin", { date: dateMedium(u.lastLoginAt, locale) }) : t("admin.accounts.neverLoggedIn")}
                    </p>
                  </div>
                  <AccountActions
                    locale={locale}
                    user={u}
                    isSelf={u.id === actor.id}
                    linkAction={u.invited ? reissueInviteAction : resetLinkAction}
                    deactivate={deactivateAction}
                    reactivate={reactivateAction}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={q || role ? t("admin.accounts.emptyFiltered") : t(`admin.accounts.empty.${tab}`)} />
          )}
        </div>

        <Section id="uitnodigen" title={t("admin.accounts.invite.title")} className="adm-split__side adm-sticky">
          <p className="muted">{t("admin.accounts.invite.lead")}</p>
          <InviteForm
            locale={locale}
            action={inviteAction}
            institutions={institutions.map((i) => ({ id: i.id, name: i.name }))}
            defaultRole={inviteRole}
            defaultInstitution={isId(inst) ? inst : undefined}
          />
        </Section>
      </div>
    </div>
  );
}
