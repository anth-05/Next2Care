"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { translator } from "@/i18n/messages";
import { LANG_COOKIE } from "@/lib/constants";

function clientLocale() {
  if (typeof document === "undefined") return "nl" as const;
  return /(?:^|; )lang=en(?:;|$)/.test(document.cookie) || document.cookie.includes(`${LANG_COOKIE}=en`) ? ("en" as const) : ("nl" as const);
}

/** Section error state (ui-spec 3.7): what went wrong, how to fix, retry. Never a stack trace. */
export default function PlannerError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [locale, setLocale] = useState<"nl" | "en">("nl");
  useEffect(() => setLocale(clientLocale()), []);
  const t = translator(locale);
  return (
    <div className="wrap">
      <div className="alert alert--error" role="alert">
        <h1 style={{ fontSize: 20, lineHeight: "26px" }}>{t("planner.error.title")}</h1>
        <p>{t("error.500.body")}</p>
        <div className="row-actions">
          <button type="button" className="btn btn--primary" onClick={() => reset()}>
            {t("common.retry")}
          </button>
          <Link href="/planner" className="btn btn--secondary">
            {t("nav.planner.planning")}
          </Link>
        </div>
      </div>
    </div>
  );
}
