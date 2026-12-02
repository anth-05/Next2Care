/** Audit log viewer. Admin only (B-SEC-7). */
import type { FilterQuery } from "mongoose";
import { connectDb } from "@/lib/db";
import { AuditLog, User, type IAuditLog } from "@/models";
import { assertRole, type Actor } from "../actor";
import { amsterdamToUtc, addDays } from "../rules";
import { parse, z, zDate, zId } from "../validation";

export interface AuditEntryDTO {
  id: string;
  at: string;
  actorId: string | null;
  actorName: string | null;
  actorRole: IAuditLog["actorRole"];
  action: string;
  entity: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

const filterInput = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
  entity: z.string().max(40).optional(),
  action: z.string().max(60).optional(),
  actorId: zId.optional(),
  entityId: zId.optional(),
  from: zDate.optional(),
  to: zDate.optional(),
});

export async function listAuditLog(actor: Actor, input: z.input<typeof filterInput> = {}): Promise<{ items: AuditEntryDTO[]; total: number; page: number; pageSize: number }> {
  assertRole(actor, "admin");
  const f = parse(filterInput, input);
  await connectDb();
  const filter: FilterQuery<IAuditLog> = {};
  if (f.entity) filter.entity = f.entity;
  if (f.action) filter.action = { $regex: `^${f.action.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}` };
  if (f.actorId) filter.actor = f.actorId;
  if (f.entityId) filter.entityId = f.entityId;
  if (f.from || f.to) {
    filter.createdAt = {
      ...(f.from ? { $gte: amsterdamToUtc(f.from, "00:00") } : {}),
      ...(f.to ? { $lt: amsterdamToUtc(addDays(f.to, 1), "00:00") } : {}),
    };
  }
  const [total, rows] = await Promise.all([
    AuditLog.countDocuments(filter),
    AuditLog.find(filter).sort({ createdAt: -1 }).skip((f.page - 1) * f.pageSize).limit(f.pageSize).lean<IAuditLog[]>(),
  ]);
  const actorIds = [...new Set(rows.map((r) => r.actor).filter(Boolean).map(String))];
  const users = actorIds.length ? await User.find({ _id: { $in: actorIds } }, { name: 1 }).lean() : [];
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  return {
    total,
    page: f.page,
    pageSize: f.pageSize,
    items: rows.map((r) => ({
      id: String(r._id),
      at: new Date(r.createdAt).toISOString(),
      actorId: r.actor ? String(r.actor) : null,
      actorName: r.actor ? (names.get(String(r.actor)) ?? null) : null,
      actorRole: r.actorRole,
      action: r.action,
      entity: r.entity,
      entityId: r.entityId ? String(r.entityId) : null,
      before: r.before ?? null,
      after: r.after ?? null,
    })),
  };
}
