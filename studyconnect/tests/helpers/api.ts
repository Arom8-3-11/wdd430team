import { afterAll, beforeEach } from "vitest";
import { MongoClient } from "mongodb";
import { closeDb, collections } from "@/lib/server/db";
import { resetRateLimits } from "@/lib/server/rate-limit";

/** DB-backed tests run only when MONGODB_URI points at a MongoDB server. */
export const HAS_DB = Boolean(process.env.MONGODB_URI);

type Handler = (request: Request, context?: never) => Promise<Response>;
type CallOptions = {
  body?: unknown;
  form?: FormData;
  cookie?: string | null;
  params?: Record<string, string>;
  headers?: Record<string, string>;
  query?: Record<string, string | number>;
};

export type ApiResult = {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: any;
  headers: Headers;
  response: Response;
};

export async function call(
  handler: unknown,
  method: string,
  path: string,
  options: CallOptions = {},
): Promise<ApiResult> {
  const url = new URL(`http://localhost${path}`);
  for (const [k, v] of Object.entries(options.query ?? {})) {
    url.searchParams.set(k, String(v));
  }

  const headers: Record<string, string> = { ...options.headers };
  if (options.cookie) headers.cookie = options.cookie;
  if (options.body !== undefined && !["GET", "HEAD"].includes(method))
    headers["content-type"] = "application/json";

  const request = new Request(url, {
    method,
    headers,
    body:
      options.form ??
      (options.body === undefined || ["GET", "HEAD"].includes(method)
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body)),
  });

  const response = await (handler as Handler)(request, {
    params: Promise.resolve(options.params ?? {}),
  } as never);
  const text = await response.clone().text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return { status: response.status, json, headers: response.headers, response };
}

/** Registers a user through the real endpoint and returns its session cookie. */
export async function registerUser(
  register: unknown,
  name: string,
  email = `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
) {
  const result = await call(register, "POST", "/api/auth/register", {
    body: { name, email, password: "correct-horse-battery" },
  });
  if (result.status !== 201) {
    throw new Error(`register failed: ${JSON.stringify(result.json)}`);
  }
  const setCookie = result.headers.get("set-cookie") ?? "";
  return {
    cookie: setCookie.split(";")[0],
    user: result.json.data as { id: string; email: string; role: string },
  };
}

/** Drops the per-file database after the suite and clears limiter state. */
export function useTestDatabase() {
  beforeEach(() => resetRateLimits());

  afterAll(async () => {
    const client = new MongoClient(process.env.MONGODB_URI!);
    await client.db(process.env.MONGODB_DB).dropDatabase();
    await client.close();
    await closeDb();
  });
}

export async function makeAdmin(email: string) {
  const { users } = await collections();
  await users.updateOne({ emailKey: email }, { $set: { role: "admin" } });
}
