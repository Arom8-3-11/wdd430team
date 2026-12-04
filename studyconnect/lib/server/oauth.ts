import { createHash, randomBytes } from "node:crypto";
import { ApiError } from "@/lib/server/errors";

export const OAUTH_PROVIDERS = ["github", "google"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

export const isOAuthProvider = (value: string): value is OAuthProvider =>
  (OAUTH_PROVIDERS as readonly string[]).includes(value);

export const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  github: "GitHub",
  google: "Google",
};

export type OAuthProfile = {
  provider: OAuthProvider;
  /** The provider's stable id for the user (never the email). */
  subject: string;
  email: string;
  emailVerified: boolean;
  name: string;
};

type Credentials = { clientId: string; clientSecret: string };

/** Reads credentials lazily; a provider is "enabled" only when both are set. */
function credentials(provider: OAuthProvider): Credentials | null {
  const prefix = provider.toUpperCase();
  const clientId = process.env[`${prefix}_CLIENT_ID`]?.trim();
  const clientSecret = process.env[`${prefix}_CLIENT_SECRET`]?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export const isProviderEnabled = (provider: OAuthProvider) =>
  credentials(provider) !== null;

export function enabledProviders(): Record<OAuthProvider, boolean> {
  return {
    github: isProviderEnabled("github"),
    google: isProviderEnabled("google"),
  };
}

export const newState = () => randomBytes(24).toString("base64url");
export const newVerifier = () => randomBytes(32).toString("base64url");

const challengeFor = (verifier: string) =>
  createHash("sha256").update(verifier).digest("base64url");

export function authorizeUrl(
  provider: OAuthProvider,
  { redirectUri, state, verifier }: Record<string, string>,
): string {
  const creds = credentials(provider);
  if (!creds) throw new ApiError(404, "NOT_FOUND", "Provider not enabled.");

  if (provider === "github") {
    const url = new URL("https://github.com/login/oauth/authorize");
    url.search = new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: redirectUri,
      scope: "read:user user:email",
      state,
    }).toString();
    return url.toString();
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: creds.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challengeFor(verifier),
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

async function getJson(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`${new URL(url).host} responded ${response.status}`);
  }
  return response.json();
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

/** Trades the one-time `code` for the user's verified profile. */
export async function fetchProfile(
  provider: OAuthProvider,
  { code, redirectUri, verifier }: Record<string, string>,
): Promise<OAuthProfile> {
  const creds = credentials(provider);
  if (!creds) throw new ApiError(404, "NOT_FOUND", "Provider not enabled.");

  if (provider === "github") {
    const token = asRecord(
      await getJson("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          code,
          redirect_uri: redirectUri,
        }),
      }),
    );
    if (typeof token.access_token !== "string") {
      throw new Error("GitHub returned no access token");
    }
    const headers = {
      Authorization: `Bearer ${token.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "StudyConnect",
    };
    const user = asRecord(
      await getJson("https://api.github.com/user", { headers }),
    );
    const emails = await getJson("https://api.github.com/user/emails", {
      headers,
    });
    // Only a primary, verified address may identify the account.
    const primary = (Array.isArray(emails) ? emails : [])
      .map(asRecord)
      .find((e) => e.primary === true && e.verified === true);

    if (user.id === undefined || typeof primary?.email !== "string") {
      throw new ApiError(400, "EMAIL_NOT_VERIFIED", "No verified email.");
    }
    return {
      provider,
      subject: String(user.id),
      email: primary.email.toLowerCase(),
      emailVerified: true,
      name: String(user.name || user.login || ""),
    };
  }

  const token = asRecord(
    await getJson("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    }),
  );
  if (typeof token.access_token !== "string") {
    throw new Error("Google returned no access token");
  }
  const info = asRecord(
    await getJson("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
    }),
  );
  if (
    typeof info.sub !== "string" ||
    typeof info.email !== "string" ||
    info.email_verified !== true
  ) {
    throw new ApiError(400, "EMAIL_NOT_VERIFIED", "No verified email.");
  }
  return {
    provider,
    subject: info.sub,
    email: info.email.toLowerCase(),
    emailVerified: true,
    name: String(info.name ?? ""),
  };
}
