import type { ApiErrorBody, PageMeta } from "@/lib/api-response";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export type ApiResult<T> = { data: T; meta?: PageMeta };

const GENERIC = "Something went wrong. Please try again.";

/** Only same-site relative paths are valid redirect targets. */
export function safeNextPath(
  value: string | null | undefined,
  fallback = "/dashboard",
) {
  return value && /^\/(?![/\\])/.test(value) ? value : fallback;
}

/**
 * Calls the JSON API. Sends the session cookie automatically (same origin),
 * turns error bodies into `ApiClientError`, and sends signed-out users to the
 * login page when a protected request returns 401.
 */
export async function apiFetch<T>(
  path: string,
  init: Omit<RequestInit, "body"> & { json?: unknown; body?: BodyInit } = {},
): Promise<ApiResult<T>> {
  const { json, headers, ...rest } = init;
  const finalHeaders = new Headers(headers);
  finalHeaders.set("Accept", "application/json");

  let body = rest.body;
  if (json !== undefined) {
    finalHeaders.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  let response: Response;
  try {
    response = await fetch(path, { ...rest, headers: finalHeaders, body });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiClientError(
      0,
      "NETWORK",
      "Can't reach the server. Check your connection and try again.",
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.ok) {
    const parsed = payload as ApiResult<T> | null;
    return { data: parsed?.data as T, meta: parsed?.meta };
  }

  const error = (payload as ApiErrorBody | null)?.error;
  const fields: Record<string, string> = {};
  for (const detail of error?.details ?? []) {
    fields[detail.field] ??= detail.message;
  }

  if (response.status === 401 && !path.startsWith("/api/auth/")) {
    const next = window.location.pathname + window.location.search;
    // Full page load on purpose: it discards all in-memory state of the old session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(next)}`;
  }

  throw new ApiClientError(
    response.status,
    error?.code ?? "UNKNOWN",
    error?.message ?? GENERIC,
    fields,
  );
}

export function errorMessage(error: unknown) {
  return error instanceof ApiClientError ? error.message : GENERIC;
}

export function buildQuery(
  params: Record<string, string | number | boolean | undefined | null>,
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (
      value !== undefined &&
      value !== null &&
      value !== "" &&
      value !== false
    ) {
      search.set(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
