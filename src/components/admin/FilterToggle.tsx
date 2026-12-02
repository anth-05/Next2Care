"use client";

/** Phone: "Filters" button that shows/hides the filter panel (aria-expanded). Desktop (>= 1024): always shown. */
import { useId, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

export function FilterToggle({ label, activeLabel, active, children }: { label: string; activeLabel: string; active: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(active);
  const id = useId();
  return (
    <div className="adm-filter-sheet" data-open={open || undefined}>
      <button type="button" className="adm-filter-sheet__summary" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <Icon name="filter" size={20} />
        {label}
        {active ? <span className="adm-filter-sheet__on">{activeLabel}</span> : null}
      </button>
      <div id={id} className="adm-filter-sheet__panel">
        {children}
      </div>
    </div>
  );
}
