import { dateMedium } from "@/components/admin/format";
import { ConfirmButton } from "@/components/admin/forms";
import { Icon } from "@/components/admin/Icon";
import { PageHead } from "@/components/admin/PageHead";
import { LiveRefresh } from "@/components/shell";
import { Checkbox, EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { listDeletionRequests } from "@/server/services";
import { requireUser } from "@/server/session";
import { adminTitle } from "../_lib/meta";
import { runDeletionAction } from "./actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.deletions.title");

/** /beheer/verwijderverzoeken: who asked, what is kept (fiscal) vs erased; export first, then run with confirmation. */
export default async function DeletionRequestsPage() {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const list = await listDeletionRequests(actor);

  return (
    <div className="adm-page adm-page--narrow">
      <LiveRefresh />
      <PageHead title={t("admin.deletions.title")} lead={t("admin.deletions.lead")} />
      {list.length ? (
        <ul className="adm-deletions">
          {list.map((r) => (
            <li key={r.userId} className="adm-deletion">
              <div className="adm-deletion__head">
                <p className="adm-account__name">
                  {r.name}
                  <span className="adm-rolechip">{t(`admin.role.${r.role}`)}</span>
                </p>
                <p className="muted adm-small">{t("admin.deletions.requestedOn", { date: dateMedium(r.requestedAt, locale) })}</p>
              </div>
              <p>{t("admin.deletions.erase", { items: t("admin.deletions.erase.items") })}</p>
              <p>
                {t("admin.deletions.keep", {
                  items: r.fiscalOpdrachten ? t("admin.deletions.keep.items", { count: r.fiscalOpdrachten }) : t("admin.deletions.keep.none"),
                })}
              </p>
              <div className="adm-btnrow">
                <a href={`/beheer/accounts/${r.userId}/export`} className="btn btn--secondary" download>
                  <Icon name="download" size={20} />
                  {t("admin.zzp.export")}
                </a>
                <ConfirmButton
                  action={runDeletionAction}
                  values={{ userId: r.userId }}
                  trigger={t("admin.deletions.run")}
                  triggerVariant="danger"
                  triggerSize="md"
                  title={t("admin.deletions.run.title", { name: r.name })}
                  body={<p>{t("admin.deletions.run.body")}</p>}
                  confirmLabel={t("admin.deletions.run.button")}
                  backLabel={t("common.back")}
                  pendingLabel={t("common.saving")}
                >
                  <Checkbox id={`confirm-${r.userId}`} name="confirm" label={t("admin.deletions.confirm", { name: r.name })} required />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t("admin.deletions.empty")} body={t("admin.deletions.empty.body")} />
      )}
    </div>
  );
}
