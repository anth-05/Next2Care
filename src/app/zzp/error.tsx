"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/components/zzp/i18n";

/** Section error for the zzp screens: what went wrong, how to fix, retry. No stack trace (B-SEC-9). */
export default function ZzpError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    document.getElementById("main")?.focus();
  }, []);
  return (
    <div className="zwrap">
      <div className="zsection-error" role="alert">
        <h1>{t("error.500.title")}</h1>
        <p>{t("error.500.body")}</p>
        <div className="zactions__row">
          <button type="button" className="btn btn--primary" onClick={() => reset()}>
            {t("common.retry")}
          </button>
          <Link className="btn btn--secondary" href="/zzp">
            {t("error.home")}
          </Link>
        </div>
      </div>
    </div>
  );
}
