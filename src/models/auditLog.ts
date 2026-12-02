import { Schema } from "mongoose";
import { defineModel, STRICT, type Id } from "./_util";

/** Who did what to which entity, with a minimal before/after diff. Never passwords or tokens (B-SEC-7). */
export interface IAuditLog {
  _id: Id;
  /** null for the system (retention job, scripts). */
  actor?: Id | null;
  actorRole: "admin" | "planner" | "zzp" | "system";
  action: string;
  entity: string;
  entityId?: Id | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  /** Relates to invoiced hours: kept for the fiscal period instead of the normal audit period. */
  fiscal: boolean;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorRole: { type: String, enum: ["admin", "planner", "zzp", "system"], required: true },
    action: { type: String, required: true, maxlength: 60 },
    entity: { type: String, required: true, maxlength: 40 },
    entityId: { type: Schema.Types.ObjectId, default: null },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    fiscal: { type: Boolean, default: false },
  },
  { ...STRICT, timestamps: { createdAt: true, updatedAt: false } },
);
AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ entity: 1, entityId: 1, createdAt: -1 });
AuditLogSchema.index({ actor: 1, createdAt: -1 });

export const AuditLog = defineModel<IAuditLog>("AuditLog", AuditLogSchema, "auditLogs");
