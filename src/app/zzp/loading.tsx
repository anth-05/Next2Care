import { getT } from "@/i18n";

/** Text first, then a static skeleton of 3 strips (no shimmer, ui-spec 3.7). */
export default async function Loading() {
  const t = await getT();
  return (
    <div className="zwrap" aria-busy="true">
      <p className="zloading" role="status">
        {t("zzp.loading")}
      </p>
      <p className="zloading__slow">{t("common.loading.slow")}</p>
      <div className="zskeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
