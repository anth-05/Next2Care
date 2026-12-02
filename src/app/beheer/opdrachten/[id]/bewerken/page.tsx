import Link from "next/link";
import { notFound } from "next/navigation";
import { centsInput } from "@/components/admin/format";
import { OpdrachtForm } from "@/components/admin/OpdrachtForm";
import { PageHead } from "@/components/admin/PageHead";
import { Alert } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { getShift, isAppError, type ShiftDTO } from "@/server";
import { now } from "@/server/clock";
import { getConfig } from "@/server/config";
import { todayInAmsterdam } from "@/server/rules";
import { requireUser } from "@/server/session";
import { institutionOptions } from "../../../_lib/institutions";
import { adminTitle, isId } from "../../../_lib/meta";
import { updateOpdrachtAction } from "../../actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("form.opdracht.titleEdit");

/** /beheer/opdrachten/[id]/bewerken: edit an opdracht (until hours are submitted). */
export default async function EditOpdrachtPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const { id } = await params;
  if (!isId(id)) notFound();
  let shift: ShiftDTO;
  try {
    shift = await getShift(actor, id);
  } catch (e) {
    if (isAppError(e) && (e.code === "not_found" || e.code === "forbidden")) notFound();
    throw e;
  }
  const institutions = await institutionOptions(actor);
  const locked = shift.status === "cancelled" || Boolean(shift.hours) || shift.started;
  const back = { href: `/beheer/opdrachten/${shift.id}`, label: t("admin.detail.backToOpdracht") };

  return (
    <div className="adm-page">
      <PageHead back={back} title={t("form.opdracht.titleEdit")} lead={`${shift.institutionName} · ${shift.departmentName}`} />
      {locked ? (
        <Alert kind="info">
          <p>{shift.status === "cancelled" ? t("errors.shift.cancelled") : shift.hours ? t("form.opdracht.error.locked") : t("errors.shift.started")}</p>
          <Link href={back.href}>{back.label}</Link>
        </Alert>
      ) : (
        <OpdrachtForm
          mode="edit"
          locale={locale}
          institutions={institutions.filter((i) => i.id === shift.institutionId)}
          today={todayInAmsterdam(now())}
          thresholdCents={getConfig().presumptionRateThresholdCents}
          action={updateOpdrachtAction}
          initial={{
            id: shift.id,
            institutionId: shift.institutionId,
            departmentId: shift.departmentId,
            date: shift.date,
            start: shift.start,
            end: shift.end,
            breakMin: shift.breakMin,
            function: shift.function,
            rate: centsInput(shift.rateCents, locale),
            urgent: shift.urgent,
            notes: shift.notes,
          }}
        />
      )}
    </div>
  );
}
