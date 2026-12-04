import { forbidden } from "@/lib/server/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF defence for cookie-authenticated endpoints, on top of SameSite=Lax:
 * state-changing requests must come from our own origin. Requests with
 * neither Origin nor Sec-Fetch-Site (curl, server-to-server) cannot ride a
 * victim's browser cookie, so they are allowed.
 */
export function assertSameOrigin(request: Request) {
  if (SAFE_METHODS.has(request.method)) return;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw forbidden("Cross-site requests are not allowed.");
  }

  const origin = request.headers.get("origin");
  if (!origin) return;

  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw forbidden("Invalid Origin header.");
  }

  if (originHost !== host)
    throw forbidden("Cross-site requests are not allowed.");
}
