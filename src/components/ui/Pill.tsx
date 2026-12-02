import type { ReactNode } from "react";
import type { DisplayStatus } from "@/lib/constants";

/**
 * Status pill: shape + label + colour (never colour alone, ui-spec 2.2). `status` picks the
 * --st-<status> colours; `label` is the translated text (t(`status.${status}`)).
 */
export function Pill({ status, label, icon }: { status?: DisplayStatus | "urgent"; label: ReactNode; icon?: ReactNode }) {
  const style = status ? ({ "--st": `var(--st-${status})`, "--st-soft": `var(--st-${status}-soft)` } as React.CSSProperties) : undefined;
  return (
    <span className="pill" style={style}>
      {icon ?? <span className="pill__icon" aria-hidden="true" />}
      {label}
    </span>
  );
}

/** Small count badge (e.g. unread notifications). Pass an accessible label. */
export function Badge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <span className="badge" aria-label={label}>
      {count > 9 ? "9+" : count}
    </span>
  );
}
