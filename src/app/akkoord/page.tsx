import Link from "next/link";
import { redirect } from "next/navigation";
import { TermsForm } from "@/components/auth/TermsForm";
import { getT } from "@/i18n";
import { pickMessages } from "@/i18n/pick";
import { hasAcceptedCurrentTerms } from "@/server/auth";
import { homeFor, requireUser } from "@/server/session";

export const dynamic = "force-dynamic";

/** Terms acknowledgement gate (B-PAGE-2): shown when the terms version changed or was never acknowledged. */
export default async function TermsGatePage() {
  const actor = await requireUser(undefined, { allowWithoutTerms: true });
  if (await hasAcceptedCurrentTerms(actor)) redirect(homeFor(actor.role));
  const t = await getT();
  return (
    <div className="wrap panel-narrow">
      <div className="card stack">
        <h1>{t("terms.title")}</h1>
        <p>{t("terms.body")}</p>
        <p>
          <Link href="/voorwaarden" target="_blank" rel="noopener">
            {t("terms.linkTerms")}
          </Link>
          <br />
          <Link href="/privacy" target="_blank" rel="noopener">
            {t("terms.linkPrivacy")}
          </Link>
        </p>
        <TermsForm label={t("terms.checkbox")} submit={t("terms.submit")} pending={t("common.saving")} messages={pickMessages(t, ["terms.error.unchecked"])} />
      </div>
    </div>
  );
}
