import Link from "next/link";
import { getT } from "@/i18n";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="wrap panel-narrow">
      <div className="card stack">
        <h1>{t("error.404.title")}</h1>
        <p>{t("error.404.body")}</p>
        <Link className="btn btn--secondary" href="/">
          {t("error.home")}
        </Link>
      </div>
    </div>
  );
}
