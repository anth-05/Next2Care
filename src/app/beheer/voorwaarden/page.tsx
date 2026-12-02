import { PageHead } from "@/components/admin/PageHead";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getLocale, getT } from "@/i18n";
import { getSettings } from "@/server/services";
import { requireUser } from "@/server/session";
import { adminTitle } from "../_lib/meta";
import { updateSettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.settings.title");

/**
 * /beheer/voorwaarden: app settings for cancellation and payment (D7). Route named "voorwaarden" because
 * "instellingen" already means care institutions in this app.
 */
export default async function SettingsPage() {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const settings = await getSettings(actor);
  return (
    <div className="adm-page adm-page--narrow">
      <PageHead title={t("admin.settings.title")} lead={t("admin.settings.lead")} />
      <SettingsForm locale={locale} action={updateSettingsAction} initial={settings} />
    </div>
  );
}
