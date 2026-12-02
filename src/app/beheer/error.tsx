"use client";

/** Section error state (ui-spec 3.7): what went wrong, how to fix, retry. Never a stack trace or personal data. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { translator } from "@/i18n/messages";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [locale, setLocale] = useState<"nl" | "en">("nl");
  useEffect(() => setLocale(/(?:^|;\s*)lang=en(?:;|$)/.test(document.cookie) ? "en" : "nl"), []);
  const t = translator(locale);
  return (
    <div className="adm-page">
      <div className="adm-error" role="alert">
        <h1 className="adm-error__title">{t("error.500.title")}</h1>
        <p>{t("error.500.body")}</p>
        <div className="adm-btnrow">
          <button type="button" className="btn btn--primary" onClick={() => reset()}>
            {t("common.retry")}
          </button>
          <Link href="/beheer" className="btn btn--secondary">
            {t("nav.admin.today")}
          </Link>
        </div>
      </div>
    </div>
  );
}
