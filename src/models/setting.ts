import { Schema } from "mongoose";
import { defineModel, STRICT, type Id } from "./_util";

/** Key/value store for app state such as the last retention run. */
export interface ISetting {
  _id: Id;
  key: string;
  value: unknown;
  updatedAt: Date;
}

const SettingSchema = new Schema<ISetting>(
  {
    key: { type: String, required: true, unique: true, maxlength: 60 },
    value: { type: Schema.Types.Mixed, default: null },
  },
  { ...STRICT, timestamps: { createdAt: false, updatedAt: true } },
);

export const Setting = defineModel<ISetting>("Setting", SettingSchema, "settings");
