import { isMessageKey, type Translator } from "@/i18n/messages";

/** Readable label for an audit action code ("shift.created" → "Opdracht aangemaakt"); falls back to the code. */
export function auditLabel(t: Translator, action: string): string {
  const key = `admin.log.action.${action}`;
  return isMessageKey(key) ? t(key) : action;
}

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "–";
  if (Array.isArray(v)) return v.map(show).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Minimal before → after diff lines (only changed keys). No secrets are ever stored (audit.ts). */
export function diffLines(before: Record<string, unknown> | null, after: Record<string, unknown> | null): { key: string; from: string; to: string }[] {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  const out: { key: string; from: string; to: string }[] = [];
  for (const k of keys) {
    const a = show(before?.[k]);
    const b = show(after?.[k]);
    if (a !== b) out.push({ key: k, from: a, to: b });
  }
  return out.slice(0, 12);
}

export function Diff({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> | null }) {
  const lines = diffLines(before, after);
  if (!lines.length) return null;
  return (
    <ul className="adm-diff mono">
      {lines.map((l) => (
        <li key={l.key}>
          <span className="adm-diff__key">{l.key}</span> {l.from !== "–" ? <span className="adm-diff__from">{l.from}</span> : null}
          {l.from !== "–" ? <span aria-hidden="true"> → </span> : null}
          <span>{l.to}</span>
        </li>
      ))}
    </ul>
  );
}
