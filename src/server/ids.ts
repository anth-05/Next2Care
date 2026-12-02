import { Types } from "mongoose";
import { notFound } from "./errors";

/** Parse a string id from user input. Invalid ids behave like "not found" (no internals leaked). */
export function oid(id: string | Types.ObjectId | null | undefined): Types.ObjectId {
  if (id instanceof Types.ObjectId) return id;
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) throw notFound();
  return new Types.ObjectId(id);
}

export const str = (id: Types.ObjectId | string | null | undefined): string | null => (id ? String(id) : null);
