import { Schema } from "mongoose";
import {
  CANCEL_REASONS,
  FUNCTIONS,
  HOURS_STATUS,
  SHIFT_STATUS,
  SIGNUP_STATUS,
  type CancelReason,
  type CareFunction,
  type HoursStatus,
  type ShiftStatus,
  type SignupStatus,
} from "@/lib/constants";
import { defineModel, STRICT, type Id } from "./_util";

/* A shift is an "opdracht" in every user-facing text (B-DBA word list). */

export interface ISignup {
  zzp: Id;
  status: SignupStatus;
  /** Rate the zzp'er proposed when signing up (cents/hour). */
  rateCents?: number | null;
  at: Date;
  decidedAt?: Date | null;
  decidedBy?: Id | null;
}

export interface IOffer {
  zzp: Id;
  rateCents?: number | null;
  at: Date;
  expiresAt: Date;
  by: Id;
}

export interface IPlacement {
  zzp: Id;
  agreedRateCents?: number | null;
  confirmedBy?: Id | null;
  at: Date;
  via: "signup" | "offer";
  /** Version of the terms (incl. cancellation terms) that applied when the placement was made. */
  termsVersion?: string | null;
}

export interface IHours {
  start: string;
  end: string;
  breakMin: number;
  submittedAt: Date;
  status: HoursStatus;
  returnNote?: string | null;
  decidedBy?: Id | null;
  decidedAt?: Date | null;
  invoicedAt?: Date | null;
  paidAt?: Date | null;
}

export interface ICancel {
  by: Id;
  reasonCode: CancelReason;
  at: Date;
}

export interface IShift {
  _id: Id;
  institution: Id;
  department: Id;
  /** Snapshot of the department name at creation/edit time (departments can be renamed/archived). */
  departmentName: string;
  date: string;
  start: string;
  end: string;
  breakMin: number;
  /** UTC instants derived from date/start/end (Europe/Amsterdam); used for overlap and "has started". */
  startsAt: Date;
  endsAt: Date;
  function: CareFunction;
  rateCents?: number | null;
  urgent: boolean;
  notes: string;
  status: ShiftStatus;
  signups: ISignup[];
  offer?: IOffer | null;
  placement?: IPlacement | null;
  hours?: IHours | null;
  cancel?: ICancel | null;
  createdBy?: Id | null;
  createdAt: Date;
  updatedAt: Date;
}

const intCents = { type: Number, min: 0, default: null, validate: (v: number | null) => v === null || Number.isInteger(v) };

const SignupSchema = new Schema<ISignup>(
  {
    zzp: { type: Schema.Types.ObjectId, ref: "ZzpProfile", required: true },
    status: { type: String, enum: SIGNUP_STATUS, required: true },
    rateCents: intCents,
    at: { type: Date, required: true },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { ...STRICT, _id: false },
);

const OfferSchema = new Schema<IOffer>(
  {
    zzp: { type: Schema.Types.ObjectId, ref: "ZzpProfile", required: true },
    rateCents: intCents,
    at: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    by: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { ...STRICT, _id: false },
);

const PlacementSchema = new Schema<IPlacement>(
  {
    zzp: { type: Schema.Types.ObjectId, ref: "ZzpProfile", required: true },
    agreedRateCents: intCents,
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    at: { type: Date, required: true },
    via: { type: String, enum: ["signup", "offer"], required: true },
    termsVersion: { type: String, default: null },
  },
  { ...STRICT, _id: false },
);

const HoursSchema = new Schema<IHours>(
  {
    start: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    end: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    breakMin: { type: Number, min: 0, default: 0 },
    submittedAt: { type: Date, required: true },
    status: { type: String, enum: HOURS_STATUS, required: true },
    returnNote: { type: String, maxlength: 200, default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    decidedAt: { type: Date, default: null },
    invoicedAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
  },
  { ...STRICT, _id: false },
);

const CancelSchema = new Schema<ICancel>(
  {
    by: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reasonCode: { type: String, enum: CANCEL_REASONS, required: true },
    at: { type: Date, required: true },
  },
  { ...STRICT, _id: false },
);

const ShiftSchema = new Schema<IShift>(
  {
    institution: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    department: { type: Schema.Types.ObjectId, required: true },
    departmentName: { type: String, required: true, maxlength: 80 },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    start: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    end: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    breakMin: { type: Number, min: 0, default: 0 },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    function: { type: String, enum: FUNCTIONS, required: true },
    rateCents: intCents,
    urgent: { type: Boolean, default: false },
    notes: { type: String, trim: true, maxlength: 200, default: "" },
    status: { type: String, enum: SHIFT_STATUS, default: "open" },
    signups: { type: [SignupSchema], default: [] },
    offer: { type: OfferSchema, default: null },
    placement: { type: PlacementSchema, default: null },
    hours: { type: HoursSchema, default: null },
    cancel: { type: CancelSchema, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { ...STRICT, timestamps: true },
);
ShiftSchema.index({ institution: 1, date: 1 });
ShiftSchema.index({ status: 1, date: 1 });
ShiftSchema.index({ function: 1, status: 1, date: 1 });
ShiftSchema.index({ "placement.zzp": 1, startsAt: 1 });
ShiftSchema.index({ "offer.zzp": 1 });
ShiftSchema.index({ "signups.zzp": 1 });
ShiftSchema.index({ "hours.status": 1, date: 1 });

export const Shift = defineModel<IShift>("Shift", ShiftSchema, "shifts");
