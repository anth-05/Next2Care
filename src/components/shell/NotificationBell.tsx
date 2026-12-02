"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { markReadAction } from "@/app/meldingen/actions";
import { Icon, type IconName } from "@/components/planner/icons";

export interface BellItem {
  id: string;
  text: string;
  href: string;
  read: boolean;
  time: string;
  icon: IconName;
}

/**
 * Header bell (ui-spec 3.1): unread badge (max "9+"), popover with the last 20 meldingen (full-height sheet on
 * phones). Opening marks the visible ones read. Esc and outside click close; focus returns to the bell.
 * role="dialog" while open, so LiveRefresh pauses.
 */
export function NotificationBell({
  unread,
  items,
  labels,
}: {
  unread: number;
  items: BellItem[];
  labels: { bell: string; unread: string; all: string; empty: string; close: string; isNew: string };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [shownUnread] = useState(() => new Set(items.filter((i) => !i.read).map((i) => i.id)));

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const ids = items.filter((i) => !i.read).map((i) => i.id);
    if (ids.length) {
      ids.forEach((id) => shownUnread.add(id));
      void markReadAction(ids).then(() => router.refresh());
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !btnRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
    // items intentionally not a dependency: mark only what was visible when opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const label = unread > 0 ? `${labels.bell}, ${labels.unread}` : labels.bell;
  return (
    <div className="bell">
      <button
        ref={btnRef}
        type="button"
        className="header-icon"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" size={22} />
        {unread > 0 ? (
          <span className="bell__badge" aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div ref={panelRef} id={panelId} className="bell__panel" role="dialog" aria-label={labels.bell}>
          <div className="bell__head">
            <h2>{labels.bell}</h2>
            <button
              type="button"
              className="header-icon bell__close"
              aria-label={labels.close}
              onClick={() => {
                setOpen(false);
                btnRef.current?.focus();
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          {items.length === 0 ? (
            <p className="bell__empty">{labels.empty}</p>
          ) : (
            <ul className="bell__list">
              {items.map((i) => {
                const isNew = !i.read || shownUnread.has(i.id);
                return (
                  <li key={i.id}>
                    <Link href={i.href} className={["bell__item", isNew && "bell__item--unread"].filter(Boolean).join(" ")} onClick={() => setOpen(false)}>
                      <span className="bell__icon">
                        <Icon name={i.icon} size={18} />
                      </span>
                      <span className="bell__text">
                        {isNew ? <span className="sr-only">{labels.isNew}: </span> : null}
                        {i.text}
                      </span>
                      <span className="bell__time mono">{i.time}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/meldingen" className="bell__all" onClick={() => setOpen(false)}>
            {labels.all}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
