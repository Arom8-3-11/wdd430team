import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";
import { NextRequest } from "next/server";
import { handlers } from "@/auth";
import * as register from "@/app/api/auth/register/route";
import * as logout from "@/app/api/auth/logout/route";
import * as me from "@/app/api/auth/me/route";
import { collections } from "@/lib/server/db";
import { resetPassword } from "@/lib/server/services/password-reset";
import { HAS_DB, call, registerUser, useTestDatabase } from "./helpers/api";

async function credentialsLogin(email: string, password: string) {
  const csrfResponse = await handlers.GET(
    new NextRequest("http://localhost/api/auth/csrf"),
  );
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
  const csrfCookie = csrfResponse.headers.getSetCookie()[0].split(";")[0];
  return handlers.POST(
    new NextRequest("http://localhost/api/auth/callback/credentials", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        cookie: csrfCookie,
        "x-auth-return-redirect": "1",
      },
      body: new URLSearchParams({
        csrfToken,
        email,
        password,
        callbackUrl: "http://localhost/dashboard",
      }),
    }),
  );
}

describe.skipIf(!HAS_DB)("Auth.js credentials integration", () => {
  useTestDatabase();

  it("authenticates existing passwords and revokes Auth.js sessions on logout", async () => {
    const { user } = await registerUser(register.POST, "Authjs User");
    const { users } = await collections();
    await users.updateOne(
      { emailKey: user.email },
      { $set: { role: "admin" } },
    );

    const response = await credentialsLogin(
      user.email,
      "correct-horse-battery",
    );
    const sessionCookie = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith("authjs.session-token="))
      ?.split(";")[0];
    expect(sessionCookie).toBeTruthy();

    const current = await call(me.GET, "GET", "/api/auth/me", {
      cookie: sessionCookie,
    });
    expect(current.status).toBe(200);
    expect(current.json.data).toMatchObject({ id: user.id, role: "admin" });

    expect(
      (
        await call(logout.POST, "POST", "/api/auth/logout", {
          cookie: sessionCookie,
        })
      ).status,
    ).toBe(200);
    expect(
      (await call(me.GET, "GET", "/api/auth/me", { cookie: sessionCookie }))
        .status,
    ).toBe(401);
  });

  it("does not issue a session for an incorrect password", async () => {
    const { user } = await registerUser(register.POST, "Authjs Wrong Password");
    const response = await credentialsLogin(user.email, "incorrect");
    expect(
      response.headers
        .getSetCookie()
        .some((cookie) => cookie.startsWith("authjs.session-token=")),
    ).toBe(false);
  });

  it("does not fall back to a legacy session when an Auth.js cookie is invalid", async () => {
    const { cookie } = await registerUser(register.POST, "Legacy User");
    const response = await call(me.GET, "GET", "/api/auth/me", {
      cookie: `authjs.session-token=invalid; ${cookie}`,
    });
    expect(response.status).toBe(401);
  });

  it("rejects expired database sessions", async () => {
    const { user } = await registerUser(register.POST, "Expired User");
    const response = await credentialsLogin(
      user.email,
      "correct-horse-battery",
    );
    const cookie = response.headers
      .getSetCookie()
      .find((value) => value.startsWith("authjs.session-token="))
      ?.split(";")[0];
    expect(cookie).toBeTruthy();
    const { sessions } = await collections();
    await sessions.updateMany(
      { userId: new ObjectId(user.id) },
      { $set: { expiresAt: new Date(0) } },
    );
    expect((await call(me.GET, "GET", "/api/auth/me", { cookie })).status).toBe(
      401,
    );
  });

  it("revokes Auth.js sessions after a password reset", async () => {
    const { user } = await registerUser(register.POST, "Reset User");
    const response = await credentialsLogin(
      user.email,
      "correct-horse-battery",
    );
    const cookie = response.headers
      .getSetCookie()
      .find((value) => value.startsWith("authjs.session-token="))
      ?.split(";")[0];
    expect(cookie).toBeTruthy();
    const { passwordResets } = await collections();
    const token = "test-password-reset-token";
    await passwordResets.insertOne({
      _id: new ObjectId(),
      userId: new ObjectId(user.id),
      tokenHash: createHash("sha256").update(token).digest("hex"),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });
    await resetPassword(token, "new-correct-horse-battery");
    expect((await call(me.GET, "GET", "/api/auth/me", { cookie })).status).toBe(
      401,
    );
  });
});
