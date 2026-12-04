import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as start from "@/app/api/auth/oauth/[provider]/route";
import * as callback from "@/app/api/auth/oauth/[provider]/callback/route";
import * as register from "@/app/api/auth/register/route";
import * as login from "@/app/api/auth/login/route";
import { collections } from "@/lib/server/db";
import { HAS_DB, call, registerUser, useTestDatabase } from "./helpers/api";

type Provider = "github" | "google";

/** Stubs GitHub/Google so no test ever touches the network. */
function mockProviders(profile: {
  github?: {
    id: number;
    email: string | null;
    verified?: boolean;
    name?: string;
  };
  google?: { sub: string; email: string; verified?: boolean; name?: string };
}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      const json = (body: unknown) => Response.json(body);

      if (url.includes("github.com/login/oauth/access_token"))
        return json({ access_token: "gh-token" });
      if (url === "https://api.github.com/user")
        return json({
          id: profile.github?.id,
          login: "octo",
          name: profile.github?.name ?? "Octo Cat",
        });
      if (url === "https://api.github.com/user/emails")
        return json(
          profile.github?.email
            ? [
                { email: "other@example.com", primary: false, verified: true },
                {
                  email: profile.github.email,
                  primary: true,
                  verified: profile.github.verified ?? true,
                },
              ]
            : [],
        );
      if (url.includes("oauth2.googleapis.com/token"))
        return json({ access_token: "g-token" });
      if (url.includes("openidconnect.googleapis.com"))
        return json({
          sub: profile.google?.sub,
          email: profile.google?.email,
          email_verified: profile.google?.verified ?? true,
          name: profile.google?.name ?? "Gee Oogle",
        });
      throw new Error(`unexpected fetch ${url}`);
    }),
  );
}

/** Runs step 1 and returns the cookie + state the browser would hold. */
async function begin(provider: Provider, next?: string) {
  const res = await call(start.GET, "GET", `/api/auth/oauth/${provider}`, {
    params: { provider },
    query: next ? { next } : undefined,
  });
  const location = new URL(res.headers.get("location")!);
  return {
    res,
    location,
    state: location.searchParams.get("state") ?? "",
    cookie: (res.headers.get("set-cookie") ?? "").split(";")[0],
  };
}

const finish = (
  provider: Provider,
  query: Record<string, string>,
  cookie?: string,
) =>
  call(callback.GET, "GET", `/api/auth/oauth/${provider}/callback`, {
    params: { provider },
    query,
    cookie,
  });

describe.skipIf(!HAS_DB)("social sign-in (GitHub / Google)", () => {
  useTestDatabase();

  beforeEach(() => {
    vi.stubEnv("GITHUB_CLIENT_ID", "gh-id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "gh-secret");
    vi.stubEnv("GOOGLE_CLIENT_ID", "g-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "g-secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("redirects back to /login when the provider isn't configured", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "");
    const res = await call(start.GET, "GET", "/api/auth/oauth/github", {
      params: { provider: "github" },
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain(
      "/login?error=oauth_unavailable",
    );
  });

  it("rejects unknown providers", async () => {
    const res = await call(start.GET, "GET", "/api/auth/oauth/facebook", {
      params: { provider: "facebook" },
    });
    expect(res.headers.get("location")).toContain("error=oauth_unavailable");
  });

  it("starts the flow with state and an HttpOnly cookie", async () => {
    const { res, location, state } = await begin("github");
    expect(res.status).toBe(302);
    expect(location.host).toBe("github.com");
    expect(state.length).toBeGreaterThan(20);
    expect(location.searchParams.get("redirect_uri")).toBe(
      "http://localhost/api/auth/oauth/github/callback",
    );
    expect(res.headers.get("set-cookie")).toMatch(/HttpOnly/);
  });

  it("creates an account on first GitHub login and signs in", async () => {
    mockProviders({ github: { id: 42, email: "Octo@Example.com" } });
    const { state, cookie } = await begin("github", "/groups");
    const res = await finish("github", { code: "abc", state }, cookie);

    expect(res.status).toBe(302);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/groups");
    const cookies = res.headers.getSetCookie().join("\n");
    expect(cookies).toMatch(/sc_session=/);
    expect(cookies).toMatch(/sc_oauth=;/); // one-time cookie cleared

    const { users } = await collections();
    const user = await users.findOne({ emailKey: "octo@example.com" });
    expect(user).toMatchObject({
      role: "student",
      passwordHash: null,
      oauth: { github: "42" },
    });
  });

  it("reuses the same account on the next login (no duplicates)", async () => {
    mockProviders({ github: { id: 7, email: "repeat@example.com" } });
    for (let i = 0; i < 2; i++) {
      const { state, cookie } = await begin("github");
      expect(
        (await finish("github", { code: "c", state }, cookie)).status,
      ).toBe(302);
    }
    const { users } = await collections();
    expect(await users.countDocuments({ emailKey: "repeat@example.com" })).toBe(
      1,
    );
  });

  it("links to an existing account that has the same verified email", async () => {
    const { user } = await registerUser(
      register.POST,
      "Linda Link",
      "linda@example.com",
    );
    mockProviders({ google: { sub: "g-1", email: "linda@example.com" } });

    const { state, cookie } = await begin("google");
    const res = await finish("google", { code: "c", state }, cookie);
    expect(res.status).toBe(302);

    const { users } = await collections();
    const all = await users.find({ emailKey: "linda@example.com" }).toArray();
    expect(all).toHaveLength(1);
    expect(all[0]._id.toHexString()).toBe(user.id);
    expect(all[0].oauth?.google).toBe("g-1");
    expect(all[0].passwordHash).toMatch(/^scrypt\$/); // password login still works
  });

  it("never trusts an unverified email (no account takeover, no new user)", async () => {
    await registerUser(register.POST, "Victim", "victim@example.com");
    mockProviders({
      google: { sub: "evil", email: "victim@example.com", verified: false },
    });

    const { state, cookie } = await begin("google");
    const res = await finish("google", { code: "c", state }, cookie);
    expect(res.headers.get("location")).toContain("error=oauth_email");
    expect(res.headers.getSetCookie().join("\n")).not.toMatch(
      /sc_session=[^;]+;/,
    );

    const { users } = await collections();
    expect(
      (await users.findOne({ emailKey: "victim@example.com" }))?.oauth,
    ).toBeUndefined();
  });

  it("rejects GitHub accounts without a verified primary email", async () => {
    mockProviders({
      github: { id: 9, email: "x@example.com", verified: false },
    });
    const { state, cookie } = await begin("github");
    const res = await finish("github", { code: "c", state }, cookie);
    expect(res.headers.get("location")).toContain("error=oauth_email");
    const { users } = await collections();
    expect(await users.countDocuments({ emailKey: "x@example.com" })).toBe(0);
  });

  it("rejects a callback whose state doesn't match (CSRF)", async () => {
    mockProviders({ github: { id: 1, email: "csrf@example.com" } });
    const { cookie } = await begin("github");
    const res = await finish("github", { code: "c", state: "forged" }, cookie);
    expect(res.headers.get("location")).toContain("error=oauth_failed");
    const { users } = await collections();
    expect(await users.countDocuments({ emailKey: "csrf@example.com" })).toBe(
      0,
    );
  });

  it("rejects a callback without the state cookie or code", async () => {
    mockProviders({ github: { id: 1, email: "nocookie@example.com" } });
    const { state } = await begin("github");
    expect(
      (await finish("github", { code: "c", state })).headers.get("location"),
    ).toContain("error=oauth_failed");
    const { cookie } = await begin("github");
    expect(
      (await finish("github", { state: "s" }, cookie)).headers.get("location"),
    ).toContain("error=oauth_failed");
  });

  it("rejects a state cookie issued for a different provider", async () => {
    mockProviders({ google: { sub: "1", email: "mix@example.com" } });
    const { state, cookie } = await begin("github");
    const res = await finish("google", { code: "c", state }, cookie);
    expect(res.headers.get("location")).toContain("error=oauth_failed");
  });

  it("ignores an unsafe ?next= and falls back to the dashboard", async () => {
    mockProviders({ github: { id: 5, email: "next@example.com" } });
    const { state, cookie } = await begin("github", "//evil.example");
    const res = await finish("github", { code: "c", state }, cookie);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("hides provider errors from the user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("boom", { status: 500 })),
    );
    const { state, cookie } = await begin("github");
    const res = await finish("github", { code: "c", state }, cookie);
    expect(res.headers.get("location")).toContain("error=oauth_failed");
    expect(res.headers.get("location")).not.toContain("boom");
  });

  it("social-only accounts can't sign in with a password", async () => {
    mockProviders({ github: { id: 3, email: "nopass@example.com" } });
    const { state, cookie } = await begin("github");
    await finish("github", { code: "c", state }, cookie);

    const res = await call(login.POST, "POST", "/api/auth/login", {
      body: { email: "nopass@example.com", password: "anything-at-all" },
    });
    expect(res.status).toBe(401);
  });
});
