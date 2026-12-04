import type { ApiFieldError } from "@/lib/api-response";

/** An error that is safe to show to the client as-is. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: ApiFieldError[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const unauthorized = (message = "Sign in to continue.") =>
  new ApiError(401, "UNAUTHENTICATED", message);

export const forbidden = (message = "You don't have permission to do that.") =>
  new ApiError(403, "FORBIDDEN", message);

export const notFound = (what = "Resource") =>
  new ApiError(404, "NOT_FOUND", `${what} not found.`);

export const conflict = (code: string, message: string) =>
  new ApiError(409, code, message);

/**
 * MongoDB reports unique-index violations as code 11000. Some compatible
 * servers (FerretDB, used in local testing) report updates differently, so
 * the message is checked as well.
 */
export function isDuplicateKeyError(error: unknown) {
  if (typeof error !== "object" || error === null) return false;

  const { code, message } = error as { code?: unknown; message?: unknown };

  return (
    code === 11000 ||
    (typeof message === "string" &&
      /E11000|UNIQUE constraint failed/.test(message))
  );
}
