import { LiveRefresh } from "@/components/shell";
import { getT } from "@/i18n";
import { requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

/** Placeholder start page for role "planner". Screen coders replace this file. */
export default async function Page() {
  const actor = await requireUser("planner");
  const t = await getT();
  return (
    <div className="wrap">
      <LiveRefresh />
      <p className="eyebrow">{t("shell.placeholder.eyebrow")}</p>
      <h1>{t("shell.placeholder.title", { name: actor.name })}</h1>
      <p className="muted">{t("shell.placeholder.body", { role: t("header.role.planner", { institution: "" }).replace(/ · $/, "") })}</p>
    </div>
  );
}
