"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** True while refreshing would disturb the user: an open dialog or a focused form field (D7). */
export function shouldPause(doc: Document = document): boolean {
  if (doc.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')) return true;
  const el = doc.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/**
 * Live updates (D2): router.refresh() every `intervalMs` while the tab is visible and on focus/visibility
 * return. Skipped while a dialog is open or a field has focus. Render once per page that needs it.
 */
export function LiveRefresh({ intervalMs = 20_000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible" || shouldPause()) return;
      router.refresh();
    };
    const id = window.setInterval(tick, intervalMs);
    const onVisible = () => document.visibilityState === "visible" && tick();
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, intervalMs]);
  return null;
}
