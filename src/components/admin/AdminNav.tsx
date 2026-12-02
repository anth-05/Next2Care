"use client";

/**
 * Admin navigation (ui-spec 3.2): desktop left rail (232px, three groups, current item with accent-soft
 * background + 3px accent edge + aria-current), phone bottom tab bar with Vandaag, Opdrachten,
 * Aanmeldingen (badge) and "Meer" (sheet with the rest).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { Locale } from "@/lib/constants";
import { Icon, type IconName } from "./Icon";

interface Item {
  href: string;
  key: string;
  icon: IconName;
  badge?: number;
}

function isCurrent(pathname: string, href: string): boolean {
  if (href === "/beheer") return pathname === "/beheer";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function BadgeCount({ count, label }: { count?: number; label: string }) {
  if (!count) return null;
  return (
    <span className="adm-nav__badge" aria-label={label}>
      {count > 9 ? "9+" : count}
    </span>
  );
}

export function AdminNav({ locale, signups, deletions }: { locale: Locale; signups: number; deletions: number }) {
  const t = translator(locale);
  const pathname = usePathname() ?? "/beheer";
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => setMoreOpen(false), [pathname]);

  const groups: { title: string; items: Item[] }[] = [
    {
      title: t("nav.admin.group.daily"),
      items: [
        { href: "/beheer", key: "nav.admin.today", icon: "sun" },
        { href: "/beheer/opdrachten", key: "nav.admin.opdrachten", icon: "calendar" },
        { href: "/beheer/aanmeldingen", key: "nav.admin.signups", icon: "inbox", badge: signups },
        { href: "/beheer/uren", key: "nav.admin.hours", icon: "file-clock" },
      ],
    },
    {
      title: t("nav.admin.group.relations"),
      items: [
        { href: "/beheer/instellingen", key: "nav.admin.institutions", icon: "building" },
        { href: "/beheer/zzp", key: "nav.admin.zzp", icon: "user-check" },
        { href: "/beheer/accounts", key: "nav.admin.accounts", icon: "users" },
      ],
    },
    {
      title: t("nav.admin.group.admin"),
      items: [
        { href: "/beheer/logboek", key: "nav.admin.log", icon: "list" },
        { href: "/beheer/verwijderverzoeken", key: "nav.admin.deletions", icon: "trash", badge: deletions },
        { href: "/beheer/voorwaarden", key: "nav.admin.terms", icon: "file-text" },
      ],
    },
  ];
  const all = groups.flatMap((g) => g.items);
  const tabs = all.slice(0, 3);
  const rest = all.filter((i) => !tabs.includes(i));
  const moreCurrent = rest.some((i) => isCurrent(pathname, i.href));
  const moreBadge = rest.reduce((n, i) => n + (i.badge ?? 0), 0);

  return (
    <>
      <nav className="adm-rail" aria-label={t("admin.nav.label")}>
        {groups.map((g) => (
          <div key={g.title} className="adm-rail__group">
            <p className="adm-rail__title" id={`nav-${g.title}`}>
              {g.title}
            </p>
            <ul aria-labelledby={`nav-${g.title}`}>
              {g.items.map((i) => {
                const cur = isCurrent(pathname, i.href);
                return (
                  <li key={i.href}>
                    <Link href={i.href} className="adm-rail__item" aria-current={cur ? "page" : undefined}>
                      <Icon name={i.icon} size={20} />
                      <span>{t(i.key)}</span>
                      <BadgeCount count={i.badge} label={t("a11y.badgeCount", { count: i.badge ?? 0 })} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <nav className="adm-tabbar" aria-label={t("admin.nav.label")}>
        <ul>
          {tabs.map((i) => {
            const cur = isCurrent(pathname, i.href);
            return (
              <li key={i.href}>
                <Link href={i.href} className="adm-tab" aria-current={cur ? "page" : undefined}>
                  <span className="adm-tab__icon">
                    <Icon name={i.icon} size={24} />
                    <BadgeCount count={i.badge} label={t("a11y.badgeCount", { count: i.badge ?? 0 })} />
                  </span>
                  <span className="adm-tab__label">{t(i.key)}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" className="adm-tab" aria-haspopup="dialog" aria-expanded={moreOpen} data-current={moreCurrent || undefined} onClick={() => setMoreOpen(true)}>
              <span className="adm-tab__icon">
                <Icon name="ellipsis" size={24} />
                <BadgeCount count={moreBadge} label={t("a11y.badgeCount", { count: moreBadge })} />
              </span>
              <span className="adm-tab__label">{t("nav.admin.more")}</span>
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={moreOpen} onClose={() => setMoreOpen(false)} title={t("nav.admin.more")} closeLabel={t("common.close")}>
        <ul className="adm-more">
          {rest.map((i) => {
            const cur = isCurrent(pathname, i.href);
            return (
              <li key={i.href}>
                <Link href={i.href} className="adm-rail__item" aria-current={cur ? "page" : undefined} onClick={() => setMoreOpen(false)}>
                  <Icon name={i.icon} size={20} />
                  <span>{t(i.key)}</span>
                  <BadgeCount count={i.badge} label={t("a11y.badgeCount", { count: i.badge ?? 0 })} />
                </Link>
              </li>
            );
          })}
        </ul>
      </Dialog>
    </>
  );
}
