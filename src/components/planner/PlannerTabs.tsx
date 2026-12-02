"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

interface Tab {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
  badgeLabel?: string;
  /** Desktop shows this tab in the band; "Nieuw" is a page-head button there instead. */
  phoneOnly?: boolean;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/planner") return pathname === "/planner" || (pathname.startsWith("/planner/opdrachten/") && !pathname.endsWith("/nieuw"));
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Planner navigation (ui-spec 3.2): tabs in the navy band on desktop (Planning, Uren), a 3-tab bottom bar on
 * phones (Planning, Nieuw, Uren). Active tab: aria-current + shape (underline / filled icon) + colour.
 */
export function PlannerTabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const pathname = usePathname() ?? "/planner";
  return (
    <>
      <nav className="pl-bandtabs" aria-label={label}>
        <ul>
          {tabs
            .filter((t) => !t.phoneOnly)
            .map((t) => {
              const active = isActive(pathname, t.href);
              return (
                <li key={t.href}>
                  <Link href={t.href} aria-current={active ? "page" : undefined} className="pl-bandtab">
                    {t.label}
                    {t.badge ? (
                      <span className="pl-tabbadge" aria-label={t.badgeLabel}>
                        {t.badge > 9 ? "9+" : t.badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
        </ul>
      </nav>
      <nav className="tabbar" aria-label={label}>
        <ul>
          {tabs.map((t) => {
            const active = isActive(pathname, t.href);
            return (
              <li key={t.href}>
                <Link href={t.href} aria-current={active ? "page" : undefined} className="tabbar__item">
                  <span className="tabbar__icon">
                    <Icon name={t.icon} size={24} />
                    {t.badge ? (
                      <span className="pl-tabbadge tabbar__badge" aria-label={t.badgeLabel}>
                        {t.badge > 9 ? "9+" : t.badge}
                      </span>
                    ) : null}
                  </span>
                  <span>{t.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
