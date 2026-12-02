import { Schema } from "mongoose";
import { LOCALES, NOTIFY_GROUPS, ROLES, type Locale, type NotifyGroup, type Role } from "@/lib/constants";
import { defineModel, STRICT, type Id } from "./_util";

export interface IUser {
  _id: Id;
  email: string;
  /** Absent until the invite is accepted. */
  passwordHash?: string | null;
  name: string;
  role: Role;
  /** Planner only. */
  institution?: Id | null;
  /** Zzp only. */
  zzpProfile?: Id | null;
  active: boolean;
  lang: Locale;
  termsAcceptedVersion?: string | null;
  termsAcceptedAt?: Date | null;
  lastLoginAt?: Date | null;
  passwordChangedAt?: Date | null;
  /** Muted notification groups (account.notify.*). */
  notifyPrefs: { muted: NotifyGroup[] };
  deletionRequestedAt?: Date | null;
  inactivityWarnedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, default: null },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ROLES, required: true },
    institution: { type: Schema.Types.ObjectId, ref: "Institution", default: null },
    zzpProfile: { type: Schema.Types.ObjectId, ref: "ZzpProfile", default: null },
    active: { type: Boolean, default: true },
    lang: { type: String, enum: LOCALES, default: "nl" },
    termsAcceptedVersion: { type: String, default: null },
    termsAcceptedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    notifyPrefs: {
      muted: { type: [{ type: String, enum: NOTIFY_GROUPS }], default: [] },
    },
    deletionRequestedAt: { type: Date, default: null },
    inactivityWarnedAt: { type: Date, default: null },
  },
  { ...STRICT, timestamps: true },
);
UserSchema.index({ role: 1, active: 1 });
UserSchema.index({ institution: 1 });
UserSchema.index({ zzpProfile: 1 });
UserSchema.index({ deletionRequestedAt: 1 }, { partialFilterExpression: { deletionRequestedAt: { $type: "date" } } });

export const User = defineModel<IUser>("User", UserSchema, "users");
