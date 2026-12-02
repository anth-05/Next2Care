import Link from "next/link";
import { InstitutionForm } from "@/components/admin/InstitutionForms";
import { PageHead, Section } from "@/components/admin/PageHead";
import { Chip } from "@/components/admin/StatusPill";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { adminOverview, listInstitutions } from "@/server/services";
import { requireUser } from "@/server/session";
import { adminTitle } from "../_lib/meta";
import { createInstitutionAction } from "./actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.inst.title");

/** /beheer/instellingen: institutions with # afdelingen, # open (next 14 days), completeness. */
export default async function InstitutionsPage() {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const [list, overview] = await Promise.all([listInstitutions(actor, { includeInactive: true }), adminOverview(actor)]);
  const open = new Map(overview.byInstitution.map((r) => [r.institutionId, r.open]));

  return (
    <div className="adm-page">
      <PageHead title={t("admin.inst.title")} lead={t("admin.inst.lead")} />
      <div className="adm-split adm-split--list">
        <Section id="lijst" title={t("admin.inst.list")} className="adm-split__main">
          {list.length ? (
            <div className="adm-table-wrap" role="region" tabIndex={0} aria-label={t("admin.inst.list")}>
              <table className="adm-table adm-table--stack">
                <thead>
                  <tr>
                    <th scope="col">{t("admin.inst.name")}</th>
                    <th scope="col">{t("admin.inst.city")}</th>
                    <th scope="col" className="num-col">{t("admin.inst.departments")}</th>
                    <th scope="col" className="num-col">{t("admin.inst.col.open")}</th>
                    <th scope="col">{t("admin.inst.col.state")}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((i) => {
                    const active = i.departments.filter((d) => d.active);
                    const incomplete = active.filter((d) => d.incomplete).length;
                    return (
                      <tr key={i.id}>
                        <th scope="row" data-label={t("admin.inst.name")}>
                          <Link href={`/beheer/instellingen/${i.id}`}>{i.name}</Link>
                        </th>
                        <td data-label={t("admin.inst.city")}>{i.city || "–"}</td>
                        <td className="num-col mono" data-label={t("admin.inst.departments")}>
                          {active.length}
                        </td>
                        <td className="num-col mono" data-label={t("admin.inst.col.open")}>
                          {open.get(i.id) ?? 0}
                        </td>
                        <td data-label={t("admin.inst.col.state")}>
                          {!i.active ? <Chip icon="circle-slash">{t("admin.inst.archivedChip")}</Chip> : null}
                          {i.active && (incomplete || !active.length) ? <Chip problem>{t("admin.inst.dept.incompleteCount", { count: incomplete || 1 })}</Chip> : null}
                          {i.active && active.length && !incomplete ? <Chip icon="check">{t("admin.inst.complete")}</Chip> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title={t("admin.inst.empty")} />
          )}
        </Section>
        <Section id="toevoegen" title={t("admin.inst.add")} className="adm-split__side">
          <InstitutionForm locale={locale} action={createInstitutionAction} mode="new" />
        </Section>
      </div>
    </div>
  );
}
