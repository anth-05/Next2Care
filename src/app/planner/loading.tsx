import { getT } from "@/i18n";

/** Loading state: text first, then three static strip outlines (no shimmer, ui-spec 3.7). */
export default async function Loading() {
  const t = await getT();
  return (
    <div className="wrap" aria-busy="true">
      <p className="muted" role="status">
        {t("planner.loading")}
      </p>
      <div className="skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
