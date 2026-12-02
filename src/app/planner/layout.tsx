import "@/styles/planner.css";
import type { ReactNode } from "react";
import { PlannerTabs } from "@/components/planner/PlannerTabs";
import { getT } from "@/i18n";
import { plannerOverview } from "@/server/services";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

/** Planner area: role gate + navigation (band tabs on desktop, bottom tab bar on phones). */
export default async function PlannerLayout({ children }: { children: ReactNode }) {
  const actor = await requireUser("planner");
  const t = await getT();
  let hoursToCheck = 0;
  if (actor.institutionId) {
    hoursToCheck = await plannerOverview(actor)
      .then((o) => o.hoursToCheck)
      .catch(() => 0);
  }
  return (
    <div className="pl">
      <PlannerTabs
        label={t("planner.nav.label")}
        tabs={[
          { href: "/planner", label: t("nav.planner.planning"), icon: "calendar" },
          { href: "/planner/opdrachten/nieuw", label: t("nav.planner.new"), icon: "plus", phoneOnly: true },
          { href: "/planner/uren", label: t("nav.planner.hours"), icon: "fileClock", badge: hoursToCheck, badgeLabel: t("planner.nav.hoursBadge", { count: hoursToCheck }) },
        ]}
      />
      {children}
    </div>
  );
}
