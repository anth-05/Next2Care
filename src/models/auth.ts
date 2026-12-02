import { Schema } from "mongoose";
import { defineModel, STRICT, type Id } from "./_util";

/* ---------- sessions: random token in the cookie, only its SHA-256 hash here (D2) ---------- */
export interface ISession {
  _id: Id;
  tokenHash: string;
  user: Id;
  expiresAt: Date;
  lastSeenAt: Date;
  createdAt: Date;
}
const SessionSchema = new Schema<ISession>(
  {
    tokenHash: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    expiresAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
  },
  { ...STRICT, timestamps: { createdAt: true, updatedAt: false } },
);
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = defineModel<ISession>("Session", SessionSchema, "sessions");

/* ---------- invite and reset tokens: single use, hashed ---------- */
export const TOKEN_TYPES = ["invite", "reset"] as const;
export type TokenType = (typeof TOKEN_TYPES)[number];
export interface IToken {
  _id: Id;
  type: TokenType;
  tokenHash: string;
  user: Id;
  expiresAt: Date;
  usedAt?: Date | null;
  createdAt: Date;
}
const TokenSchema = new Schema<IToken>(
  {
    type: { type: String, enum: TOKEN_TYPES, required: true },
    tokenHash: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { ...STRICT, timestamps: { createdAt: true, updatedAt: false } },
);
TokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Token = defineModel<IToken>("Token", TokenSchema, "tokens");

/* ---------- login attempts: one document per e-mail address ---------- */
export interface ILoginAttempt {
  _id: Id;
  email: string;
  failures: Date[];
  lockedUntil?: Date | null;
  updatedAt: Date;
}
const LoginAttemptSchema = new Schema<ILoginAttempt>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    failures: { type: [Date], default: [] },
    lockedUntil: { type: Date, default: null },
  },
  { ...STRICT, timestamps: { createdAt: false, updatedAt: true } },
);
LoginAttemptSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 24 * 3600 });
export const LoginAttempt = defineModel<ILoginAttempt>("LoginAttempt", LoginAttemptSchema, "loginAttempts");
