import { ZodError, type ZodType } from "zod";
import { fail, readJson, validationFail } from "@/lib/api-response";
import { ConfigError } from "@/lib/server/config";
import type { UserDoc } from "@/lib/server/db";
import { assertSameOrigin } from "@/lib/server/csrf";
import {
  ApiError,
  isDuplicateKeyError,
  unauthorized,
} from "@/lib/server/errors";
import { getUserFromRequest } from "@/lib/server/session";

type RouteContext<P> = { params: Promise<P> };

type HandlerArgs<P, Auth extends boolean> = {
  request: Request;
  params: P;
  user: Auth extends true ? UserDoc : UserDoc | null;
};

/**
 * Wraps a route handler with the cross-cutting rules every endpoint needs:
 * same-origin check, authentication (server-side, default on), and one place
 * that turns errors into the standard `{ error: { code, message } }` body.
 */
export function apiRoute<
  P = Record<string, never>,
  Auth extends boolean = true,
>(
  options: { auth?: Auth },
  handler: (args: HandlerArgs<P, Auth>) => Promise<Response>,
) {
  return async (
    request: Request,
    context?: RouteContext<P>,
  ): Promise<Response> => {
    try {
      assertSameOrigin(request);

      const user = await getUserFromRequest(request);
      if (!user && options.auth !== false) throw unauthorized();

      const params = (context ? await context.params : {}) as P;

      return await handler({
        request,
        params,
        user: user as HandlerArgs<P, Auth>["user"],
      });
    } catch (error) {
      return errorResponse(error, request);
    }
  };
}

export function errorResponse(error: unknown, request: Request) {
  if (error instanceof ApiError) {
    return fail(error.status, error.code, error.message, error.details);
  }

  if (error instanceof ZodError) return validationFail(error);

  if (isDuplicateKeyError(error)) {
    return fail(409, "CONFLICT", "That item already exists.");
  }

  if (error instanceof ConfigError || isConnectionError(error)) {
    console.error(`${request.method} ${new URL(request.url).pathname}`, error);
    return fail(
      503,
      "SERVICE_UNAVAILABLE",
      "The service is temporarily unavailable. Try again later.",
    );
  }

  console.error(`${request.method} ${new URL(request.url).pathname}`, error);
  return fail(500, "INTERNAL_ERROR", "Something went wrong. Try again later.");
}

function errorName(error: unknown) {
  return error instanceof Error ? error.name : "";
}

function isConnectionError(error: unknown) {
  return /MongoServerSelectionError|MongoNetworkError|MongoNetworkTimeoutError/.test(
    errorName(error),
  );
}

/** Reads and validates a JSON body with a Zod schema. */
export async function parseBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<T> {
  const raw = await readJson(request);

  if (raw === null) {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  return schema.parse(raw);
}

/** Validates URL search params with a Zod schema. */
export function parseQuery<T>(request: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  return schema.parse(params);
}
