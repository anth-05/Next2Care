"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

export interface ZzpTab {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
  /** Screen-reader text for the badge, e.g. "3 nieuw". */
  badgeLabel?: string;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/zzp") return pathname === "/zzp" || pathname.startsWith("/zzp/opdrachten") || pathname.startsWith("/zzp/beschikbaarheid");
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * zzp navigation (ui-spec 3.2): bottom tab bar on phone (< 1024, safe-area aware), tabs inside the navy
 * band on desktop. Same markup; zzp.css switches the layout. Active tab: icon + label in accent,
 * a bar above (phone) / teal underline (desktop) and aria-current="page".
 */
export function ZzpTabs({ tabs, label }: { tabs: ZzpTab[]; label: string }) {
  const pathname = usePathname() ?? "/zzp";
  return (
    <nav className="ztabs" aria-label={label}>
      <ul className="ztabs__list">
        {tabs.map((tab) => {
          const active = isActive(pathname, tab.href);
          return (
            <li key={tab.href}>
              <Link href={tab.href} className="ztabs__tab" aria-current={active ? "page" : undefined}>
                <span className="ztabs__icon">
                  <Icon name={tab.icon} size={24} />
                  {tab.badge && tab.badge > 0 ? (
                    <span className="ztabs__badge" aria-hidden="true">
                      {tab.badge > 9 ? "9+" : tab.badge}
                    </span>
                  ) : null}
                </span>
                <span className="ztabs__label">{tab.label}</span>
                {tab.badge && tab.badge > 0 ? <span className="sr-only">, {tab.badgeLabel ?? String(tab.badge)}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
