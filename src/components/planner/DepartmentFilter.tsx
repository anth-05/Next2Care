"use client";

import { useRef } from "react";

/**
 * Department filter for the week view: a plain GET form (works without JS) that submits on change.
 * Keeps the selected week.
 */
export function DepartmentFilter({
  label,
  allLabel,
  applyLabel,
  week,
  value,
  options,
}: {
  label: string;
  allLabel: string;
  applyLabel: string;
  week: string;
  value: string;
  options: { value: string; label: string }[];
}) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} method="get" action="/planner" className="pl-filter">
      <input type="hidden" name="week" value={week} />
      <label htmlFor="pl-dept" className="sr-only">
        {label}
      </label>
      <select id="pl-dept" name="afdeling" className="select" defaultValue={value} onChange={() => ref.current?.requestSubmit()}>
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="btn btn--secondary btn--sm">
          {applyLabel}
        </button>
      </noscript>
    </form>
  );
}
