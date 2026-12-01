import type { PageMeta } from "@/lib/api-response";

export function pageMeta(
  page: number,
  pageSize: number,
  total: number,
): PageMeta {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export const skipFor = (page: number, pageSize: number) =>
  (page - 1) * pageSize;
