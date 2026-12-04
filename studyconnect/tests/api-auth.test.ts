import { describe, expect, it } from "vitest";
import * as register from "@/app/api/auth/register/route";
import * as login from "@/app/api/auth/login/route";
import * as logout from "@/app/api/auth/logout/route";
import * as me from "@/app/api/auth/me/route";
import * as profile from "@/app/api/profile/route";
import * as assignments from "@/app/api/assignments/route";
import { collections } from "@/lib/server/db";
import { HAS_DB, call, registerUser, useTestDatabase } from "./helpers/api";

describe.skipIf(!HAS_DB)("authentication API", () => {
  useTestDatabase();

  it("registers, sets an HttpOnly SameSite cookie and never returns the hash", async () => {
    const result = await call(register.POST, "POST", "/api/auth/register", {
      body: {
        name: "Ada Lovelace",
        email: "Ada@Example.com",
        password: "correct-horse-battery",
      },
    });

    expect(result.status).toBe(201);
    expect(result.json.data).toMatchObject({
      email: "ada@example.com",
      role: "student",
    });
    expect(JSON.stringify(result.json)).not.toMatch(/password|hash/i);

    const cookie = result.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it("stores a hashed password and a hashed session token", async () => {
    const { cookie } = await registerUser(register.POST, "Grace Hopper");
    const token = cookie.split("=")[1];
    const { users, sessions } = await collections();

    const user = await users.findOne({ emailKey: "grace.hopper@example.com" });
    expect(user?.passwordHash).toMatch(/^scrypt\$/);
    expect(user?.passwordHash).not.toContain("correct-horse-battery");

    const rows = await sessions.find({}).toArray();
    expect(rows.some((s) => s.tokenHash === token)).toBe(false);
  });

  it("rejects duplicate emails (case-insensitive) with 409", async () => {
    await registerUser(register.POST, "First User", "dupe@example.com");
    const again = await call(register.POST, "POST", "/api/auth/register", {
      body: {
        name: "Second",
        email: "DUPE@example.com",
        password: "correct-horse-battery",
      },
    });
    expect(again.status).toBe(409);
    expect(again.json.error.code).toBe("EMAIL_TAKEN");
  });

  it("validates registration input with field errors", async () => {
    const result = await call(register.POST, "POST", "/api/auth/register", {
      body: { name: "A", email: "not-an-email", password: "short" },
    });
    expect(result.status).toBe(422);
    const fields = result.json.error.details.map(
      (d: { field: string }) => d.field,
    );
    expect(fields).toEqual(
      expect.arrayContaining(["name", "email", "password"]),
    );
  });

  it("does not let a client choose its own role", async () => {
    const result = await call(register.POST, "POST", "/api/auth/register", {
      body: {
        name: "Mallory",
        email: "mallory@example.com",
        password: "correct-horse-battery",
        role: "admin",
      },
    });
    expect(result.json.data.role).toBe("student");
  });

  it("logs in with the right password and gives the same error for wrong password and unknown email", async () => {
    await registerUser(register.POST, "Login User", "login@example.com");

    const good = await call(login.POST, "POST", "/api/auth/login", {
      body: { email: "LOGIN@example.com", password: "correct-horse-battery" },
    });
    expect(good.status).toBe(200);

    const wrong = await call(login.POST, "POST", "/api/auth/login", {
      body: { email: "login@example.com", password: "wrong-password-here" },
    });
    const unknown = await call(login.POST, "POST", "/api/auth/login", {
      body: { email: "nobody@example.com", password: "wrong-password-here" },
    });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.json).toEqual(unknown.json);
  });

  it("rate-limits repeated failed logins", async () => {
    let last = 0;
    for (let i = 0; i < 12; i++) {
      last = (
        await call(login.POST, "POST", "/api/auth/login", {
          body: { email: "brute@example.com", password: "guess-number-" + i },
        })
      ).status;
    }
    expect(last).toBe(429);
  });

  it("/me needs a session, and logout invalidates it server-side", async () => {
    expect((await call(me.GET, "GET", "/api/auth/me")).status).toBe(401);

    const { cookie } = await registerUser(register.POST, "Session User");
    expect((await call(me.GET, "GET", "/api/auth/me", { cookie })).status).toBe(
      200,
    );

    const out = await call(logout.POST, "POST", "/api/auth/logout", { cookie });
    expect(out.status).toBe(200);
    expect(out.headers.get("set-cookie")).toMatch(/Max-Age=0/);

    // The old cookie value no longer works, even if a client keeps it.
    expect((await call(me.GET, "GET", "/api/auth/me", { cookie })).status).toBe(
      401,
    );
  });

  it("rejects expired sessions", async () => {
    const { cookie } = await registerUser(register.POST, "Expiring User");
    const { sessions } = await collections();
    await sessions.updateMany(
      {},
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );
    expect((await call(me.GET, "GET", "/api/auth/me", { cookie })).status).toBe(
      401,
    );
  });

  it("blocks cross-site state-changing requests", async () => {
    const { cookie } = await registerUser(register.POST, "Csrf Victim");
    const forged = await call(assignments.POST, "POST", "/api/assignments", {
      cookie,
      headers: { origin: "https://evil.example" },
      body: { title: "Injected", dueDate: "2030-01-01T10:00:00Z" },
    });
    expect(forged.status).toBe(403);

    const fetchMetadata = await call(
      assignments.POST,
      "POST",
      "/api/assignments",
      {
        cookie,
        headers: { "sec-fetch-site": "cross-site" },
        body: { title: "Injected", dueDate: "2030-01-01T10:00:00Z" },
      },
    );
    expect(fetchMetadata.status).toBe(403);

    const sameOrigin = await call(
      assignments.POST,
      "POST",
      "/api/assignments",
      {
        cookie,
        headers: { origin: "http://localhost" },
        body: { title: "Legit", dueDate: "2030-01-01T10:00:00Z" },
      },
    );
    expect(sameOrigin.status).toBe(201);
  });

  it("updates only the signed-in user's profile", async () => {
    const { cookie } = await registerUser(register.POST, "Profile User");
    const result = await call(profile.PATCH, "PATCH", "/api/profile", {
      cookie,
      body: { name: "New Name", role: "admin", email: "x@example.com" },
    });
    expect(result.status).toBe(200);
    expect(result.json.data.name).toBe("New Name");
    expect(result.json.data.role).toBe("student");
    expect(result.json.data.email).toBe("profile.user@example.com");
  });
});
