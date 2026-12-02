import { Schema } from "mongoose";
import { BIG_RESULTS, FUNCTIONS, type BigResult, type CareFunction } from "@/lib/constants";
import { defineModel, STRICT, type Id } from "./_util";

/** Checks recorded by Next2Care: dates and who, never documents (B-CHK-1..3). Admin-only fields. */
export interface IChecks {
  bigNumber?: string | null;
  bigResult?: BigResult | null;
  bigCheckedAt?: Date | null;
  bigCheckedBy?: Id | null;
  vogSeenAt?: Date | null;
  vogIssueDate?: string | null;
  vogCheckedBy?: Id | null;
  kvkCheckedAt?: Date | null;
  wtzaCheckedAt?: Date | null;
  diplomaCheckedAt?: Date | null;
}

export interface IZzpProfile {
  _id: Id;
  /** Login account; null once the account is deleted and only fiscal data remains. */
  user?: Id | null;
  name: string;
  functions: CareFunction[];
  ownRateCents?: number | null;
  kvkNumber: string;
  phone: string;
  /** "Niet beschikbaar" dates, YYYY-MM-DD. Optional information (B-DBA-4). */
  unavailable: string[];
  checks: IChecks;
  deletionRequestedAt?: Date | null;
  anonymisedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ChecksSchema = new Schema<IChecks>(
  {
    bigNumber: { type: String, trim: true, maxlength: 20, default: null },
    bigResult: { type: String, enum: [...BIG_RESULTS, null], default: null },
    bigCheckedAt: { type: Date, default: null },
    bigCheckedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    vogSeenAt: { type: Date, default: null },
    vogIssueDate: { type: String, default: null },
    vogCheckedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    kvkCheckedAt: { type: Date, default: null },
    wtzaCheckedAt: { type: Date, default: null },
    diplomaCheckedAt: { type: Date, default: null },
  },
  { ...STRICT, _id: false },
);

const ZzpProfileSchema = new Schema<IZzpProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    functions: { type: [{ type: String, enum: FUNCTIONS }], default: [] },
    ownRateCents: { type: Number, min: 0, default: null, validate: (v: number | null) => v === null || Number.isInteger(v) },
    kvkNumber: { type: String, trim: true, maxlength: 8, default: "" },
    phone: { type: String, trim: true, maxlength: 30, default: "" },
    unavailable: { type: [String], default: [] },
    checks: { type: ChecksSchema, default: () => ({}) },
    deletionRequestedAt: { type: Date, default: null },
    anonymisedAt: { type: Date, default: null },
  },
  { ...STRICT, timestamps: true },
);
ZzpProfileSchema.index({ user: 1 });
ZzpProfileSchema.index({ functions: 1 });
ZzpProfileSchema.index({ name: 1 });

export const ZzpProfile = defineModel<IZzpProfile>("ZzpProfile", ZzpProfileSchema, "zzpProfiles");
