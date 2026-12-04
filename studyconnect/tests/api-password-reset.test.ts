import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as register from "@/app/api/auth/register/route";
import * as login from "@/app/api/auth/login/route";
import * as me from "@/app/api/auth/me/route";
import * as forgot from "@/app/api/auth/forgot-password/route";
import * as reset from "@/app/api/auth/reset-password/route";
import { collections } from "@/lib/server/db";
import { HAS_DB, call, registerUser, useTestDatabase } from "./helpers/api";

const sent: { to: string; subject: string; text: string }[] = [];

vi.mock("@/lib/server/mail", () => ({
  canSendResetEmails: () => true,
  isMailConfigured: () => true,
  sendMail: vi.fn(
    async (mail: { to: string; subject: string; text: string }) => {
      sent.push(mail);
    },
  ),
}));

const tokenFrom = (text: string) => /token=([\w-]+)/.exec(text)?.[1] ?? "";
const ask = (email: string) =>
  call(forgot.POST, "POST", "/api/auth/forgot-password", { body: { email } });

describe.skipIf(!HAS_DB)("forgot / reset password", () => {
  useTestDatabase();
  beforeEach(() => {
    sent.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("emails a reset link for a known account", async () => {
    await registerUser(register.POST, "Reset Me", "reset@example.com");
    const res = await ask("Reset@Example.com");
    expect(res.status).toBe(202);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("reset@example.com");
    expect(sent[0].text).toContain("http://localhost/reset-password?token=");
  });

  it("answers identically for unknown emails and sends nothing", async () => {
    const res = await ask("ghost@example.com");
    expect(res.status).toBe(202);
    expect(res.json).toEqual({ data: { sent: true } });
    expect(sent).toHaveLength(0);
  });

  it("stores only a hash of the token", async () => {
    await registerUser(register.POST, "Hash Check", "hash@example.com");
    await ask("hash@example.com");
    const token = tokenFrom(sent[0].text);
    const { passwordResets } = await collections();
    const doc = await passwordResets.findOne({});
    expect(doc?.tokenHash).toBeTruthy();
    expect(doc?.tokenHash).not.toContain(token);
  });

  it("changes the password, signs out old sessions and burns the token", async () => {
    const { cookie } = await registerUser(
      register.POST,
      "Full Flow",
      "flow@example.com",
    );
    await ask("flow@example.com");
    const token = tokenFrom(sent[0].text);

    const done = await call(reset.POST, "POST", "/api/auth/reset-password", {
      body: { token, password: "a-brand-new-password" },
    });
    expect(done.status).toBe(200);

    // Old session is gone, old password fails, new password works.
    expect((await call(me.GET, "GET", "/api/auth/me", { cookie })).status).toBe(
      401,
    );
    expect(
      (
        await call(login.POST, "POST", "/api/auth/login", {
          body: {
            email: "flow@example.com",
            password: "correct-horse-battery",
          },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await call(login.POST, "POST", "/api/auth/login", {
          body: { email: "flow@example.com", password: "a-brand-new-password" },
        })
      ).status,
    ).toBe(200);

    // The link only works once.
    const again = await call(reset.POST, "POST", "/api/auth/reset-password", {
      body: { token, password: "another-new-password" },
    });
    expect(again.status).toBe(400);
    expect(again.json.error.code).toBe("INVALID_TOKEN");
  });

  it("only the newest link works", async () => {
    await registerUser(register.POST, "Two Links", "two@example.com");
    await ask("two@example.com");
    await ask("two@example.com");
    const [first, second] = sent.map((m) => tokenFrom(m.text));
    const body = (token: string) => ({
      token,
      password: "a-brand-new-password",
    });

    expect(
      (
        await call(reset.POST, "POST", "/api/auth/reset-password", {
          body: body(first),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await call(reset.POST, "POST", "/api/auth/reset-password", {
          body: body(second),
        })
      ).status,
    ).toBe(200);
  });

  it("rejects expired and made-up tokens", async () => {
    await registerUser(register.POST, "Expired", "old@example.com");
    await ask("old@example.com");
    const token = tokenFrom(sent[0].text);
    const { passwordResets } = await collections();
    await passwordResets.updateMany(
      {},
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );

    for (const t of [token, "x".repeat(43)]) {
      const res = await call(reset.POST, "POST", "/api/auth/reset-password", {
        body: { token: t, password: "a-brand-new-password" },
      });
      expect(res.status).toBe(400);
    }
  });

  it("validates the new password", async () => {
    const res = await call(reset.POST, "POST", "/api/auth/reset-password", {
      body: { token: "x".repeat(43), password: "short" },
    });
    expect(res.status).toBe(422);
  });

  it("lets a social-only account set a password", async () => {
    const { users } = await collections();
    await users.insertOne({
      _id: new (await import("mongodb")).ObjectId(),
      name: "Social Only",
      email: "social@example.com",
      emailKey: "social@example.com",
      passwordHash: null,
      oauth: { github: "1" },
      role: "student",
      createdAt: new Date(),
    });
    await ask("social@example.com");
    const res = await call(reset.POST, "POST", "/api/auth/reset-password", {
      body: {
        token: tokenFrom(sent[0].text),
        password: "now-i-have-a-password",
      },
    });
    expect(res.status).toBe(200);
    expect(
      (
        await call(login.POST, "POST", "/api/auth/login", {
          body: {
            email: "social@example.com",
            password: "now-i-have-a-password",
          },
        })
      ).status,
    ).toBe(200);
  });

  it("rate limits repeated requests for one email", async () => {
    await registerUser(register.POST, "Spammed", "spam@example.com");
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++)
      statuses.push((await ask("spam@example.com")).status);
    expect(statuses).toEqual([202, 202, 202, 429, 429]);
    expect(sent).toHaveLength(3);
  });
});
