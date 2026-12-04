import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  authorizeUrl,
  enabledProviders,
  isOAuthProvider,
} from "@/lib/server/oauth";
import { appOrigin } from "@/lib/server/app-url";
import { proxy } from "@/proxy";
import { SESSION_COOKIE_NAME } from "@/lib/shared/session-cookie";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";

afterEach(() => vi.unstubAllEnvs());

describe("OAuth provider configuration", () => {
  it("only accepts the known providers", () => {
    expect(isOAuthProvider("github")).toBe(true);
    expect(isOAuthProvider("google")).toBe(true);
    expect(isOAuthProvider("facebook")).toBe(false);
    expect(isOAuthProvider("../etc")).toBe(false);
  });

  it("enables a provider only when both id and secret are set", () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "");
    vi.stubEnv("GOOGLE_CLIENT_ID", "gid");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "gsecret");
    expect(enabledProviders()).toEqual({ github: false, google: true });
  });

  it("builds authorize URLs with state, and PKCE for Google", () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "gh-id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "gh-secret");
    vi.stubEnv("GOOGLE_CLIENT_ID", "g-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "g-secret");
    const args = { redirectUri: "http://x/cb", state: "S", verifier: "V" };

    const gh = new URL(authorizeUrl("github", args));
    expect(gh.host).toBe("github.com");
    expect(gh.searchParams.get("state")).toBe("S");
    expect(gh.searchParams.get("client_id")).toBe("gh-id");
    expect(gh.toString()).not.toContain("gh-secret");

    const g = new URL(authorizeUrl("google", args));
    expect(g.searchParams.get("code_challenge_method")).toBe("S256");
    expect(g.searchParams.get("code_challenge")).toBeTruthy();
    expect(g.toString()).not.toContain("g-secret");
    expect(g.toString()).not.toContain("V&"); // the verifier itself is never sent
  });
});

describe("appOrigin (host-header poisoning guard)", () => {
  const request = new Request("http://evil.example/api/auth/forgot-password");

  it("prefers APP_URL over the request", () => {
    vi.stubEnv("APP_URL", "https://studyconnect.example/");
    expect(appOrigin(request)).toBe("https://studyconnect.example");
  });

  it("falls back to the request origin outside production", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(appOrigin(request)).toBe("http://evil.example");
  });
});

describe("password reset schemas", () => {
  it("normalises the email and enforces password rules", () => {
    expect(forgotPasswordSchema.parse({ email: " A@B.com " }).email).toBe(
      "a@b.com",
    );
    expect(forgotPasswordSchema.safeParse({ email: "nope" }).success).toBe(
      false,
    );
    expect(
      resetPasswordSchema.safeParse({
        token: "x".repeat(30),
        password: "short",
      }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        token: "short",
        password: "long-enough-pass",
      }).success,
    ).toBe(false);
  });
});

describe("proxy (entry page routing)", () => {
  const req = (path: string, signedIn = false) =>
    new NextRequest(`http://localhost${path}`, {
      headers: signedIn ? { cookie: `${SESSION_COOKIE_NAME}=abc` } : {},
    });

  it("sends signed-out visitors from / to the welcome page", () => {
    const res = proxy(req("/"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/welcome");
  });

  it("lets signed-in users reach /", () => {
    expect(proxy(req("/", true)).headers.get("location")).toBeNull();
  });

  it("still protects private pages with a ?next= return path", () => {
    const res = proxy(req("/assignments?page=2"));
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/assignments?page=2");
  });
});

beforeEach(() => vi.restoreAllMocks());
