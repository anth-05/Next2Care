import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { centsToInput, dayLong } from "@/components/planner/format";
import { Icon } from "@/components/planner/icons";
import { OpdrachtForm } from "@/components/planner/OpdrachtForm";
import { Alert } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { getConfig } from "@/server/config";
import { isAppError } from "@/server/errors";
import { todayInAmsterdam } from "@/server/rules";
import { getShift, listInstitutions, type ShiftDTO } from "@/server/services";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("shared.meta.title", { page: t("form.opdracht.titleEdit") }) };
}

/** /planner/opdrachten/[id]/bewerken: edit while allowed (not cancelled, no hours, not started). */
export default async function EditOpdrachtPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser("planner");
  const t = await getT();
  const locale = await getLocale();
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  let s: ShiftDTO;
  try {
    s = await getShift(actor, id);
  } catch (e) {
    if (isAppError(e) && (e.code === "not_found" || e.code === "forbidden")) notFound();
    throw e;
  }
  const [institution] = await listInstitutions(actor);
  const departments = institution.departments.filter((d) => d.active || d.id === s.departmentId);
  const blocked = s.status === "cancelled" ? "errors.shift.cancelled" : s.hours ? "form.opdracht.error.locked" : s.started ? "errors.shift.started" : null;
  const functionLocked = s.status !== "open" || s.signups.some((x) => x.status === "pending");

  return (
    <div className="wrap">
      <Link href={`/planner/opdrachten/${s.id}`} className="backlink">
        <Icon name="arrowLeft" size={16} />
        {t("planner.detail.facts")}
      </Link>
      <header className="pagehead">
        <div>
          <p className="eyebrow">{dayLong(s.date, locale)}</p>
          <h1>{t("form.opdracht.titleEdit")}</h1>
        </div>
      </header>
      {blocked ? (
        <Alert kind="info">{t(blocked)}</Alert>
      ) : (
        <>
          {s.placement || s.offer || s.signups.some((x) => x.status === "pending") ? <Alert kind="info">{t("planner.form.editNotify")}</Alert> : null}
          <OpdrachtForm
            mode="edit"
            locale={locale}
            shiftId={s.id}
            departments={departments}
            initial={{
              departmentId: s.departmentId,
              function: s.function,
              date: s.date,
              start: s.start,
              end: s.end,
              breakMin: String(s.breakMin),
              rate: centsToInput(s.rateCents, locale),
              urgent: s.urgent,
              notes: s.notes,
              count: "1",
            }}
            functionLocked={functionLocked}
            thresholdCents={getConfig().presumptionRateThresholdCents}
            today={todayInAmsterdam(new Date())}
            institutionName={institution.name}
          />
        </>
      )}
    </div>
  );
}
