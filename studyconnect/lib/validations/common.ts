import { z } from "zod";

export const MAX_PAGE_SIZE = 50;

/** Shared `?page=&pageSize=` fields. */
export const paginationFields = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(12),
};

export const searchField = z
  .string()
  .trim()
  .max(100, "Search must have at most 100 characters.")
  .optional()
  .transform((value) => value || undefined);

export const booleanFlag = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => value === "true");
