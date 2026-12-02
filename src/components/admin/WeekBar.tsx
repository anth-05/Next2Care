import Link from "next/link";
import { translator } from "@/i18n";
import type { Locale } from "@/lib/constants";
import { Icon } from "./Icon";

/** "‹ Week 50 · 7–13 dec 2026 › Vandaag" (and the month variant): links, so it works without JS. */
export function PeriodBar({
  label,
  prevHref,
  nextHref,
  todayHref,
  prevLabel,
  nextLabel,
  locale,
}: {
  label: string;
  prevHref: string;
  nextHref: string;
  todayHref?: string;
  prevLabel: string;
  nextLabel: string;
  locale: Locale;
}) {
  const t = translator(locale);
  return (
    <div className="adm-period">
      <NavButton to={prevHref} label={prevLabel} icon="chevron-left" />
      <p className="adm-period__label" aria-live="polite">
        {label}
      </p>
      <NavButton to={nextHref} label={nextLabel} icon="chevron-right" />
      {todayHref ? (
        <Link href={todayHref} className="btn btn--secondary btn--sm">
          {t("common.today")}
        </Link>
      ) : null}
    </div>
  );
}

/** Prev/next as a GET form with a real button (works without JS; named "Vorige week/maand"). */
function NavButton({ to, label, icon }: { to: string; label: string; icon: "chevron-left" | "chevron-right" }) {
  const url = new URL(to, "http://local");
  return (
    <form method="get" action={url.pathname} className="adm-inline-form">
      {[...url.searchParams.entries()].map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" className="adm-iconbtn" aria-label={label} title={label}>
        <Icon name={icon} size={20} />
      </button>
    </form>
  );
}

/** Build a URL with query params, dropping empty values. */
export function href(path: string, params: Record<string, string | number | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
