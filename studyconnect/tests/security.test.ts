import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import { assertSameOrigin } from "@/lib/server/csrf";
import { rateLimit } from "@/lib/server/rate-limit";
import { sanitizeFileName, validateUpload } from "@/lib/server/files";
import { escapeRegex, parseObjectId } from "@/lib/server/db";
import { ApiError } from "@/lib/server/errors";

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const hash = await hashPassword("a long enough password");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("a long enough password", hash)).toBe(true);
    expect(await verifyPassword("another password", hash)).toBe(false);
  });

  it("salts every hash", async () => {
    expect(await hashPassword("same password!")).not.toBe(
      await hashPassword("same password!"),
    );
  });

  it("rejects malformed stored values instead of throwing", async () => {
    expect(await verifyPassword("x", "not-a-hash")).toBe(false);
  });
});

describe("assertSameOrigin", () => {
  const req = (method: string, headers: Record<string, string> = {}) =>
    new Request("https://app.example/api/x", { method, headers });

  it("never blocks safe methods", () => {
    expect(() =>
      assertSameOrigin(req("GET", { origin: "https://evil.example" })),
    ).not.toThrow();
  });

  it("allows same-origin and header-less requests", () => {
    expect(() =>
      assertSameOrigin(
        req("POST", { origin: "https://app.example", host: "app.example" }),
      ),
    ).not.toThrow();
    expect(() => assertSameOrigin(req("POST"))).not.toThrow();
  });

  it("blocks a foreign Origin, cross-site fetch metadata and garbage origins", () => {
    expect(() =>
      assertSameOrigin(
        req("DELETE", { origin: "https://evil.example", host: "app.example" }),
      ),
    ).toThrow(ApiError);
    expect(() =>
      assertSameOrigin(req("POST", { "sec-fetch-site": "cross-site" })),
    ).toThrow(ApiError);
    expect(() =>
      assertSameOrigin(req("POST", { origin: "not a url" })),
    ).toThrow(ApiError);
  });
});

describe("rateLimit", () => {
  it("allows up to the limit, then throws 429, then resets", () => {
    const opts = { limit: 2, windowMs: 1000 };
    rateLimit("k", opts, 0);
    rateLimit("k", opts, 1);
    expect(() => rateLimit("k", opts, 2)).toThrow(/Too many/);
    expect(() => rateLimit("k", opts, 1001)).not.toThrow();
  });

  it("tracks keys independently", () => {
    const opts = { limit: 1, windowMs: 1000 };
    rateLimit("a", opts, 0);
    expect(() => rateLimit("b", opts, 0)).not.toThrow();
  });
});

describe("input helpers", () => {
  it("escapes regex metacharacters", () => {
    expect(new RegExp(escapeRegex("a.b*(c)")).test("a.b*(c)")).toBe(true);
    expect(new RegExp(escapeRegex("a.b")).test("axb")).toBe(false);
  });

  it("parses only 24-hex ids", () => {
    expect(parseObjectId("a".repeat(24))).not.toBeNull();
    expect(parseObjectId("a".repeat(23))).toBeNull();
    expect(parseObjectId("{$ne:1}")).toBeNull();
  });
});

describe("upload validation", () => {
  it("strips paths, quotes and control characters from file names", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName('C:\\x\\a"b.pdf')).toBe("ab.pdf");
    expect(sanitizeFileName("..hidden")).toBe("hidden");
    expect(sanitizeFileName("\u0000\u0001")).toBe("file");
  });

  it("accepts real content and rejects mismatches", async () => {
    const pdf = new File([new TextEncoder().encode("%PDF-1.7 body")], "a.pdf");
    expect((await validateUpload(pdf)).mimeType).toBe("application/pdf");

    const fake = new File([new TextEncoder().encode("MZ executable")], "a.pdf");
    await expect(validateUpload(fake)).rejects.toMatchObject({
      code: "FILE_CONTENT_MISMATCH",
    });

    const svg = new File([new TextEncoder().encode("<svg/>")], "a.svg");
    await expect(validateUpload(svg)).rejects.toMatchObject({
      code: "UNSUPPORTED_FILE_TYPE",
    });
  });
});
