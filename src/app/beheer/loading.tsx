import { getT } from "@/i18n";

/** Loading state: text first, then three static strip outlines (no shimmer, ui-spec 3.7). */
export default async function AdminLoading() {
  const t = await getT();
  return (
    <div className="adm-page" aria-busy="true">
      <p className="muted" role="status">
        {t("common.loading")}
      </p>
      <div className="adm-skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
