import Link from "next/link";
import { notFound } from "next/navigation";
import { money } from "@/components/admin/format";
import { ActionButton, ConfirmButton } from "@/components/admin/forms";
import { DepartmentForm, InstitutionForm } from "@/components/admin/InstitutionForms";
import { PageHead, Section } from "@/components/admin/PageHead";
import { Chip } from "@/components/admin/StatusPill";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { getInstitution, isAppError } from "@/server";
import { requireUser } from "@/server/session";
import { adminTitle, isId } from "../../_lib/meta";
import {
  addDepartmentAction,
  deleteInstitutionAction,
  setDepartmentActiveAction,
  setInstitutionActiveAction,
  updateDepartmentAction,
  updateInstitutionAction,
} from "../actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.inst.detail");

/** /beheer/instellingen/[id]: gegevens + max tarief (left), afdelingen with address, arrival info, contact (right). */
export default async function InstitutionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const { id } = await params;
  if (!isId(id)) notFound();
  let inst: Awaited<ReturnType<typeof getInstitution>>;
  try {
    inst = await getInstitution(actor, id);
  } catch (e) {
    if (isAppError(e) && e.code === "not_found") notFound();
    throw e;
  }
  const active = inst.departments.filter((d) => d.active);
  const archived = inst.departments.filter((d) => !d.active);

  return (
    <div className="adm-page">
      <PageHead
        back={{ href: "/beheer/instellingen", label: t("admin.inst.title") }}
        eyebrow={inst.city || undefined}
        title={inst.name}
        lead={inst.maxRateCents !== null ? `${t("admin.inst.maxRate")}: ${money(inst.maxRateCents, locale)} ${t("common.perHour")}` : undefined}
        actions={
          inst.active ? (
            <Link href={`/beheer/opdrachten/nieuw?inst=${inst.id}`} className="btn btn--secondary">
              {t("admin.opdrachten.new")}
            </Link>
          ) : null
        }
      />
      {!inst.active ? (
        <p className="adm-banner">
          <Chip icon="circle-slash">{t("admin.inst.archivedChip")}</Chip> {t("admin.inst.archived.body")}
        </p>
      ) : null}

      <div className="adm-detail">
        <div className="adm-detail__side adm-detail__side--first">
          <Section id="gegevens" title={t("account.details")}>
            <InstitutionForm locale={locale} action={updateInstitutionAction} mode="edit" initial={{ id: inst.id, name: inst.name, city: inst.city, maxRateCents: inst.maxRateCents }} />
          </Section>

          <Section id="planners" title={t("admin.inst.planners")}>
            {inst.planners.length ? (
              <ul className="adm-plainlist">
                {inst.planners.map((p) => (
                  <li key={p.id}>
                    <Link href={`/beheer/accounts?tab=${p.active ? "active" : "inactive"}&q=${encodeURIComponent(p.email)}`}>{p.name}</Link>
                    {!p.active ? <span className="muted"> · {t("admin.accounts.tab.inactive")}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title={t("admin.inst.planners.empty")} action={<Link href={`/beheer/accounts?invite=planner&inst=${inst.id}`}>{t("admin.accounts.invite")}</Link>} />
            )}
          </Section>

          <Section id="archief" title={t("admin.inst.manage")}>
            <div className="adm-btnrow">
              {inst.active ? (
                <ConfirmButton
                  action={setInstitutionActiveAction}
                  values={{ id: inst.id, active: "false" }}
                  trigger={t("admin.inst.archive")}
                  title={t("admin.inst.archive.title", { name: inst.name })}
                  body={<p>{t("admin.inst.archive.body")}</p>}
                  confirmLabel={t("admin.inst.archive")}
                  backLabel={t("common.back")}
                  pendingLabel={t("common.saving")}
                />
              ) : (
                <ActionButton action={setInstitutionActiveAction} values={{ id: inst.id, active: "true" }} label={t("admin.inst.restore")} pendingLabel={t("common.saving")} />
              )}
              <ConfirmButton
                action={deleteInstitutionAction}
                values={{ id: inst.id }}
                trigger={t("admin.inst.delete")}
                title={t("admin.inst.delete.title", { name: inst.name })}
                body={<p>{t("admin.inst.delete.body")}</p>}
                confirmLabel={t("admin.inst.delete")}
                backLabel={t("common.back")}
                pendingLabel={t("common.saving")}
              />
            </div>
          </Section>
        </div>

        <div className="adm-detail__main">
          <Section id="afdelingen" title={t("admin.inst.departments")}>
            {active.length ? (
              <ul className="adm-depts">
                {active.map((d) => (
                  <li key={d.id} className="adm-dept">
                    <details>
                      <summary className="adm-dept__summary">
                        <span className="adm-dept__name">{d.name}</span>
                        <span className="adm-dept__meta">
                          {d.address || t("admin.inst.dept.noAddress")}
                          {d.contactName ? ` · ${d.contactName}` : ""}
                        </span>
                        {d.incomplete || !d.contactName ? <Chip problem>{t("admin.inst.dept.incomplete")}</Chip> : null}
                        <span className="adm-dept__edit">{t("common.edit")}</span>
                      </summary>
                      <div className="adm-dept__body">
                        <DepartmentForm locale={locale} institutionId={inst.id} action={updateDepartmentAction} initial={d} submitLabel={t("common.saveChanges")} />
                        <ActionButton
                          action={setDepartmentActiveAction}
                          values={{ institutionId: inst.id, departmentId: d.id, active: "false" }}
                          label={t("admin.inst.dept.archive")}
                          pendingLabel={t("common.saving")}
                          variant="ghost"
                        />
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title={t("admin.inst.dept.empty")} />
            )}
            {archived.length ? (
              <div className="adm-archived">
                <h3>{t("admin.inst.dept.archivedTitle")}</h3>
                <ul className="adm-plainlist">
                  {archived.map((d) => (
                    <li key={d.id} className="adm-plainlist__row">
                      <span>{d.name}</span>
                      <ActionButton
                        action={setDepartmentActiveAction}
                        values={{ institutionId: inst.id, departmentId: d.id, active: "true" }}
                        label={t("admin.inst.restore")}
                        pendingLabel={t("common.saving")}
                        variant="ghost"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Section>

          <Section id="afdeling-toevoegen" title={t("admin.inst.dept.add")}>
            <DepartmentForm locale={locale} institutionId={inst.id} action={addDepartmentAction} submitLabel={t("admin.inst.dept.add")} />
          </Section>
        </div>
      </div>
    </div>
  );
}
