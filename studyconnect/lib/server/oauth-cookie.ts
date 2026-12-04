import { IS_PRODUCTION } from "@/lib/server/config";
import type { OAuthProvider } from "@/lib/server/oauth";

export const OAUTH_COOKIE_NAME = IS_PRODUCTION ? "__Host-sc_oauth" : "sc_oauth";

const MAX_AGE_SECONDS = 600;

export type OAuthCookie = {
  provider: OAuthProvider;
  state: string;
  verifier: string;
  next: string;
};

const attributes = (maxAge: number) =>
  [
    "Path=/",
    "HttpOnly",
    // Lax so the browser sends it on the top-level redirect back from the provider.
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    ...(IS_PRODUCTION ? ["Secure"] : []),
  ].join("; ");

export const oauthCookie = (value: OAuthCookie) =>
  `${OAUTH_COOKIE_NAME}=${Buffer.from(JSON.stringify(value)).toString("base64url")}; ${attributes(MAX_AGE_SECONDS)}`;

export const clearedOAuthCookie = () =>
  `${OAUTH_COOKIE_NAME}=; ${attributes(0)}`;

export function readOAuthCookie(request: Request): OAuthCookie | null {
  const header = request.headers.get("cookie") ?? "";
  const part = header
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${OAUTH_COOKIE_NAME}=`));
  if (!part) return null;

  try {
    const value = JSON.parse(
      Buffer.from(
        part.slice(OAUTH_COOKIE_NAME.length + 1),
        "base64url",
      ).toString(),
    ) as Partial<OAuthCookie>;
    return value &&
      typeof value.state === "string" &&
      typeof value.verifier === "string" &&
      typeof value.next === "string" &&
      typeof value.provider === "string"
      ? (value as OAuthCookie)
      : null;
  } catch {
    return null;
  }
}
