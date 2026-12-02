import type { Types } from "mongoose";
import { AuditLog, type IAuditLog } from "@/models";
import type { Actor } from "./actor";

/** Keys never written to the audit log (B-SEC-7). */
const SECRET_KEYS = /^(passwordHash|password|tokenHash|token|newPassword|currentPassword)$/i;

function plain(value: unknown): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && "toHexString" in (value as object)) return String(value);
  if (Array.isArray(value)) return value.map(plain);
  if (value instanceof Map) return plain(Object.fromEntries(value));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEYS.test(k) || k === "__v") continue;
      out[k] = plain(v);
    }
    return out;
  }
  return value;
}

/**
 * Minimal diff: only top-level keys whose (serialised) value changed.
 * Returns null/null when nothing changed.
 */
export function diff(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): { before: Record<string, unknown> | null; after: Record<string, unknown> | null } {
  const b = (plain(before ?? null) as Record<string, unknown> | null) ?? null;
  const a = (plain(after ?? null) as Record<string, unknown> | null) ?? null;
  if (!b || !a) return { before: b, after: a };
  const ob: Record<string, unknown> = {};
  const oa: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (JSON.stringify(b[k]) !== JSON.stringify(a[k])) {
      ob[k] = b[k] ?? null;
      oa[k] = a[k] ?? null;
    }
  }
  return { before: Object.keys(ob).length ? ob : null, after: Object.keys(oa).length ? oa : null };
}

export interface AuditInput {
  action: string;
  entity: string;
  entityId?: Types.ObjectId | string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  /** Hours/invoice related: kept for the fiscal retention period. */
  fiscal?: boolean;
}

/** Write one audit entry. `actor` null = system. Never throws into the caller's flow. */
export async function audit(actor: Actor | null, input: AuditInput): Promise<void> {
  const d = diff(input.before, input.after);
  const doc: Partial<IAuditLog> = {
    actor: actor ? (actor.id as unknown as Types.ObjectId) : null,
    actorRole: actor ? actor.role : "system",
    action: input.action,
    entity: input.entity,
    entityId: (input.entityId ?? null) as Types.ObjectId | null,
    before: d.before,
    after: d.after,
    fiscal: Boolean(input.fiscal),
  };
  try {
    await AuditLog.create(doc);
  } catch (err) {
    console.error("Audit log write failed", { action: input.action, entity: input.entity, err: (err as Error).message });
  }
}
