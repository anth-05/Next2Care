import type { Metadata } from "next";
import Link from "next/link";
import { centsToInput, dayShort, plusDays } from "@/components/planner/format";
import { Icon } from "@/components/planner/icons";
import { OpdrachtForm, type OpdrachtValues } from "@/components/planner/OpdrachtForm";
import { Alert } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { getConfig } from "@/server/config";
import { todayInAmsterdam } from "@/server/rules";
import { getShift, listInstitutions, listInstitutionShifts, type ShiftDTO } from "@/server/services";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("shared.meta.title", { page: t("form.opdracht.titleNew") }) };
}

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** /planner/opdrachten/nieuw: create opdrachten. Prefills from ?from=<id> (copy) or the last one posted, and ?date=. */
export default async function NewOpdrachtPage({ searchParams }: { searchParams: Search }) {
  const actor = await requireUser("planner");
  const t = await getT();
  const locale = await getLocale();
  const sp = await searchParams;
  const today = todayInAmsterdam(new Date());

  if (!actor.institutionId) {
    return (
      <div className="wrap">
        <h1>{t("form.opdracht.titleNew")}</h1>
        <Alert kind="info">{t("planner.noInstitution")}</Alert>
      </div>
    );
  }
  const [institution] = await listInstitutions(actor);
  const departments = institution.departments.filter((d) => d.active);

  // Source for prefill: an explicit copy, else the most recently created opdracht (planner never retypes).
  let source: ShiftDTO | null = null;
  let copied = false;
  const fromId = one(sp.from);
  if (/^[a-f\d]{24}$/i.test(fromId)) {
    source = await getShift(actor, fromId).catch(() => null);
    copied = Boolean(source);
  }
  if (!source) {
    const recent = await listInstitutionShifts(actor, { from: plusDays(today, -60), to: plusDays(today, 90) }).catch(() => []);
    source = recent.reduce<ShiftDTO | null>((a, b) => (!a || b.createdAt > a.createdAt ? b : a), null);
  }
  const dateParam = one(sp.date);
  const initial: OpdrachtValues = {
    departmentId: source && departments.some((d) => d.id === source.departmentId) ? source.departmentId : departments.length === 1 ? departments[0].id : "",
    function: source?.function ?? "",
    date: /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && dateParam >= today ? dateParam : "",
    start: source?.start ?? "07:00",
    end: source?.end ?? "15:00",
    breakMin: String(source?.breakMin ?? 30),
    rate: centsToInput(source?.rateCents, locale),
    urgent: false,
    notes: copied ? (source?.notes ?? "") : "",
    count: "1",
  };

  return (
    <div className="wrap">
      <Link href="/planner" className="backlink">
        <Icon name="arrowLeft" size={16} />
        {t("nav.planner.planning")}
      </Link>
      <header className="pagehead">
        <div>
          <p className="eyebrow">{t("planner.home.eyebrow", { institution: institution.name })}</p>
          <h1>{t("form.opdracht.titleNew")}</h1>
        </div>
      </header>
      {copied && source ? <Alert kind="info">{t("planner.form.copyNote", { date: dayShort(source.date, locale) })}</Alert> : null}
      {departments.length === 0 ? (
        <Alert kind="info">{t("planner.noDepartments")}</Alert>
      ) : (
        <OpdrachtForm
          mode="new"
          locale={locale}
          departments={departments}
          initial={initial}
          functionLocked={false}
          thresholdCents={getConfig().presumptionRateThresholdCents}
          today={today}
          institutionName={institution.name}
        />
      )}
    </div>
  );
}
