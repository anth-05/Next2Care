import "@/styles/shared.css";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { Icon } from "@/components/planner/icons";
import { amsterdamDate, amsterdamTime, dayShort } from "@/components/planner/format";
import { notificationHref, notificationIcon, notificationText } from "@/components/planner/notifications";
import { setLocaleAction } from "@/i18n/actions";
import { getLocale, getT } from "@/i18n";
import type { Actor } from "@/server/actor";
import { listNotifications } from "@/server/services/notifications";
import { NotificationBell, type BellItem } from "./NotificationBell";

/**
 * Navy band: wordmark, role chip, NL | EN switch, notification bell, account link, logout.
 * On phones the logout button moves to /account (spec 3.1: NL | EN · bell · account).
 */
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

  let bell: { unread: number; items: BellItem[] } | null = null;
  if (actor) {
    const today = amsterdamDate(new Date().toISOString());
    bell = await listNotifications(actor, { limit: 20 })
      .then(({ unread, items }) => ({
        unread,
        items: items.map((n) => {
          const d = amsterdamDate(n.createdAt);
          return {
            id: n.id,
            text: notificationText(t, locale, n),
            href: notificationHref(actor.role, n),
            read: n.read,
            time: d === today ? amsterdamTime(n.createdAt) : dayShort(d, locale),
            icon: notificationIcon(n.type),
          };
        }),
      }))
      .catch(() => null);
  }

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
          {actor && bell ? (
            <NotificationBell
              unread={bell.unread}
              items={bell.items}
              labels={{
                bell: t("header.bell"),
                unread: t("header.bell.unread", { count: bell.unread }),
                all: t("header.bell.all"),
                empty: t("header.bell.empty"),
                close: t("common.close"),
                isNew: t("shared.notifications.new"),
              }}
            />
          ) : null}
          {actor ? (
            <Link href="/account" className="header-icon" aria-label={t("header.account")} title={t("header.account")}>
              <Icon name="user" size={22} />
            </Link>
          ) : null}
          {actor ? (
            <form action={logoutAction} className="header-logout">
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
