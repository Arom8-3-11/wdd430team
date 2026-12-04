import type { ObjectId } from "mongodb";
import { parseObjectId } from "@/lib/server/db";
import { notFound } from "@/lib/server/errors";

/** Malformed ids are reported as 404, the same as ids that don't exist. */
export function requireId(value: string, what: string): ObjectId {
  const id = parseObjectId(value);
  if (!id) throw notFound(what);
  return id;
}
