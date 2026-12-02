import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { setLocaleAction } from "@/i18n/actions";
import { getLocale, getT } from "@/i18n";
import type { Actor } from "@/server/actor";

/** Navy band: wordmark, role chip, NL | EN switch, logout. Screen coders add tabs/bell below or inside. */
export async function Header({ actor, institutionName }: { actor: Actor | null; institutionName?: string | null }) {
  const t = await getT();
  const locale = await getLocale();
  const role =
    actor?.role === "admin"
      ? t("header.role.admin")
      : actor?.role === "planner"
        ? t("header.role.planner", { institution: institutionName ?? "" })
        : actor?.role === "zzp"
          ? t("header.role.zzp")
          : null;
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link href="/" className="wordmark" aria-label={t("header.home")}>
          NEXT<span>2</span>CARE<small aria-hidden="true">Planning</small>
        </Link>
        <div className="site-header__right">
          {role ? <span className="role-chip">{role}</span> : null}
          <form action={setLocaleAction} className="lang-switch" aria-label={t("header.lang.label")}>
            <button type="submit" name="lang" value="nl" aria-pressed={locale === "nl"} lang="nl" aria-label="Nederlands">
              {t("header.lang.nl")}
            </button>
            <button type="submit" name="lang" value="en" aria-pressed={locale === "en"} lang="en" aria-label="English">
              {t("header.lang.en")}
            </button>
          </form>
          {actor ? (
            <form action={logoutAction}>
              <button type="submit" className="header-btn">
                {t("header.logout")}
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </header>
  );
}
