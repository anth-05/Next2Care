import "@/styles/admin.css";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/AdminNav";
import { getLocale } from "@/i18n";
import { listDeletionRequests, listShiftsAdmin } from "@/server/services";
import { now } from "@/server/clock";
import { todayInAmsterdam } from "@/server/rules";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

/** Admin shell: rail (desktop) / tab bar (phone) + content column. Badges: sign-ups to confirm, deletion requests. */
export default async function BeheerLayout({ children }: { children: ReactNode }) {
  const actor = await requireUser("admin");
  const locale = await getLocale();
  const [signups, deletions] = await Promise.all([
    listShiftsAdmin(actor, { status: "open", displayStatus: "aangemeld", from: todayInAmsterdam(now()), pageSize: 1 })
      .then((r) => r.total)
      .catch(() => 0),
    listDeletionRequests(actor)
      .then((r) => r.length)
      .catch(() => 0),
  ]);
  return (
    <div className="adm">
      <AdminNav locale={locale} signups={signups} deletions={deletions} />
      <div className="adm-content">{children}</div>
    </div>
  );
}
