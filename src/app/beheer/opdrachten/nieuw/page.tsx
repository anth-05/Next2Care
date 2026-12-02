import Link from "next/link";
import { OpdrachtForm } from "@/components/admin/OpdrachtForm";
import { PageHead } from "@/components/admin/PageHead";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { now } from "@/server/clock";
import { getConfig } from "@/server/config";
import { todayInAmsterdam } from "@/server/rules";
import { requireUser } from "@/server/session";
import { institutionOptions } from "../../_lib/institutions";
import { adminTitle, isDate, isId, sp } from "../../_lib/meta";
import { createOpdrachtAction } from "../actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("form.opdracht.titleNew");

/** /beheer/opdrachten/nieuw: create an opdracht on behalf of an institution. */
export default async function NewOpdrachtPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const today = todayInAmsterdam(now());
  const institutions = (await institutionOptions(actor)).filter((i) => i.departments.length > 0);
  const instParam = sp(params, "inst");
  const inst = institutions.find((i) => isId(instParam) && i.id === instParam) ?? institutions[0];
  const date = sp(params, "date");

  return (
    <div className="adm-page">
      <PageHead back={{ href: "/beheer/opdrachten", label: t("admin.opdrachten.title") }} title={t("form.opdracht.titleNew")} lead={t("admin.form.lead")} />
      {inst ? (
        <OpdrachtForm
          mode="new"
          locale={locale}
          institutions={institutions}
          today={today}
          thresholdCents={getConfig().presumptionRateThresholdCents}
          action={createOpdrachtAction}
          initial={{
            institutionId: inst.id,
            departmentId: inst.departments[0]?.id ?? "",
            date: isDate(date) && date >= today ? date : "",
            start: "07:00",
            end: "15:00",
            breakMin: 30,
            function: "",
            rate: "",
            urgent: false,
            notes: "",
          }}
        />
      ) : (
        <EmptyState title={t("admin.form.noInstitutions")} action={<Link href="/beheer/instellingen">{t("admin.inst.add")}</Link>} />
      )}
    </div>
  );
}
