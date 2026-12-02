import mongoose, { type Model, type Schema } from "mongoose";

/** Re-use compiled models across hot reloads and test files. */
export function defineModel<T>(name: string, schema: Schema<T>, collection: string): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema, collection);
}

/** Options shared by every schema: unknown fields throw instead of being dropped silently. */
export const STRICT = { strict: "throw", strictQuery: true } as const;

export type Id = mongoose.Types.ObjectId;
