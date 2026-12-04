import type { ZodError } from "zod";

export type ApiFieldError = {
  field: string;
  message: string;
};

export type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: ApiFieldError[];
  };
};

type OkOptions = { meta?: PageMeta; headers?: HeadersInit };

/** Success envelope: `{ data }`, plus `meta` for paginated lists. */
export function ok<T>(data: T, status = 200, options: OkOptions = {}) {
  const body = options.meta ? { data, meta: options.meta } : { data };
  return Response.json(body, { status, headers: options.headers });
}

export function fail(
  status: number,
  code: string,
  message: string,
  details?: ApiFieldError[],
) {
  const body: ApiErrorBody = { error: { code, message, details } };
  return Response.json(body, { status });
}

export function validationFail(error: ZodError) {
  const details = error.issues.map((issue) => ({
    field: issue.path.join(".") || "(body)",
    message: issue.message,
  }));

  return fail(
    422,
    "VALIDATION_ERROR",
    "The submitted data is invalid.",
    details,
  );
}

/** Parses a JSON body; returns null when the body is missing or malformed. */
export async function readJson(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
