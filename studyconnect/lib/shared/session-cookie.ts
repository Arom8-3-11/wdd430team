/**
 * Shared by the proxy and the API. The `__Host-` prefix (production only,
 * where the cookie is Secure) stops sibling subdomains from overwriting it.
 */
export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-sc_session" : "sc_session";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
