import "@/styles/zzp.css";
import type { ReactNode } from "react";
import { ZzpLocaleProvider } from "@/components/zzp/i18n";
import { ZzpTabs, type ZzpTab } from "@/components/zzp/ZzpTabs";
import { getLocale, getT } from "@/i18n";
import { zzpOverview } from "@/server/services";
import { requireUser } from "@/server/session";

/**
 * zzp area shell: 4 tabs (ui-spec 3.2). Phone: bottom tab bar with safe-area inset; desktop: tabs in
 * the navy band under the header. Badges: Opdrachten = open offers, Open = matching open opdrachten,
 * Uren = hours to submit. Counts refresh with LiveRefresh (router.refresh re-renders this layout).
 */
export default async function ZzpLayout({ children }: { children: ReactNode }) {
  const actor = await requireUser("zzp");
  const t = await getT();
  const locale = await getLocale();
  const counts = await zzpOverview(actor).catch(() => null);
  const tabs: ZzpTab[] = [
    { href: "/zzp", label: t("nav.zzp.mine"), icon: "calendar-check", badge: counts?.offers ?? 0, badgeLabel: t("a11y.badgeCount", { count: counts?.offers ?? 0 }) },
    { href: "/zzp/open", label: t("nav.zzp.open"), icon: "search", badge: counts?.openMatching ?? 0, badgeLabel: t("a11y.badgeCount", { count: counts?.openMatching ?? 0 }) },
    { href: "/zzp/uren", label: t("nav.zzp.hours"), icon: "file-clock", badge: counts?.hoursToSubmit ?? 0, badgeLabel: t("zzp.nav.hoursBadge", { count: counts?.hoursToSubmit ?? 0 }) },
    { href: "/zzp/profiel", label: t("nav.zzp.profile"), icon: "user" },
  ];
  return (
    <ZzpLocaleProvider locale={locale}>
      <div className="zzp">
        <ZzpTabs tabs={tabs} label={t("zzp.nav.label")} />
        <div className="zzp__body">{children}</div>
      </div>
    </ZzpLocaleProvider>
  );
}
