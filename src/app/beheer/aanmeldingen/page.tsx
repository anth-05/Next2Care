import Link from "next/link";
import { AdminStrip } from "@/components/admin/AdminStrip";
import { PageHead } from "@/components/admin/PageHead";
import { SignupReviewRow, type Blocker } from "@/components/admin/SignupReview";
import { LiveRefresh } from "@/components/shell";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { listShiftsAdmin, listSignupBlockers, listZzps } from "@/server/services";
import { now } from "@/server/clock";
import { getConfig } from "@/server/config";
import { todayInAmsterdam } from "@/server/rules";
import { requireUser } from "@/server/session";
import { adminTitle } from "../_lib/meta";
import { confirmPlacementAction, declineSignupAction } from "../opdrachten/actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.signups.title");

/** /beheer/aanmeldingen: pending sign-ups grouped per opdracht (earliest first), review rows (ui-spec 3.5). */
export default async function AdminSignupsPage() {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const list = await listShiftsAdmin(actor, { status: "open", displayStatus: "aangemeld", from: todayInAmsterdam(now()), pageSize: 200 });
  const shifts = list.items.filter((s) => !s.started);
  const [blockers, zzps] = await Promise.all([listSignupBlockers(actor, shifts.map((s) => s.id)), shifts.length ? listZzps(actor) : Promise.resolve([])]);
  const functions = new Map(zzps.map((z) => [z.id, z.functions as string[]]));
  const threshold = getConfig().presumptionRateThresholdCents;

  return (
    <div className="adm-page adm-page--narrow">
      <LiveRefresh />
      <PageHead title={t("admin.signups.title")} lead={t("admin.signups.lead")} />
      {shifts.length === 0 ? (
        <EmptyState title={t("admin.signups.empty")} action={<Link href="/beheer/opdrachten?status=open">{t("admin.signups.empty.action")}</Link>} />
      ) : (
        <div className="adm-review-groups">
          {shifts.map((s) => {
            const pending = s.signups.filter((x) => x.status === "pending");
            return (
              <section key={s.id} id={`opdracht-${s.id}`} className="adm-review-group" aria-label={`${s.institutionName} · ${s.departmentName}`}>
                <AdminStrip shift={s} locale={locale} thresholdCents={threshold} showDate />
                <ul className="adm-review-list">
                  {pending.map((x) => (
                    <SignupReviewRow
                      key={x.zzpProfileId}
                      locale={locale}
                      shiftId={s.id}
                      shiftRateCents={s.rateCents}
                      signup={x}
                      blocker={(blockers[s.id]?.[x.zzpProfileId] ?? null) as Blocker}
                      functionCodes={functions.get(x.zzpProfileId) ?? []}
                      confirmAction={confirmPlacementAction}
                      declineAction={declineSignupAction}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
