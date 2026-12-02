import { Schema } from "mongoose";
import { NOTIFICATION_TYPES, type NotificationType } from "@/lib/constants";
import { defineModel, STRICT, type Id } from "./_util";

/**
 * In-app notification. Text is rendered at display time from `type` + `params` in the reader's language,
 * so params hold only the short facts needed (date, time, institution, department, function, name).
 */
export interface INotification {
  _id: Id;
  user: Id;
  type: NotificationType;
  params: Record<string, string>;
  shift?: Id | null;
  readAt?: Date | null;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    params: { type: Map, of: String, default: {} },
    shift: { type: Schema.Types.ObjectId, ref: "Shift", default: null },
    readAt: { type: Date, default: null },
  },
  { ...STRICT, timestamps: { createdAt: true, updatedAt: false } },
);
NotificationSchema.index({ user: 1, createdAt: -1 });
NotificationSchema.index({ createdAt: 1 });

export const Notification = defineModel<INotification>("Notification", NotificationSchema, "notifications");
