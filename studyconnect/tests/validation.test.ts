import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validations/auth";
import {
  groupQuerySchema,
  groupSchema,
  groupUpdateSchema,
} from "@/lib/validations/group";
import { materialMetaSchema } from "@/lib/validations/material";
import { checkFileForUpload, MAX_UPLOAD_BYTES } from "@/lib/shared/files";
import { buildQuery, safeNextPath } from "@/lib/client/api";

describe("registerSchema", () => {
  const valid = {
    name: "Ada Lovelace",
    email: " Ada@Example.COM ",
    password: "correct-horse-battery",
  };

  it("normalises the email and accepts valid input", () => {
    expect(registerSchema.parse(valid)).toMatchObject({
      email: "ada@example.com",
      name: "Ada Lovelace",
    });
  });

  it("reports a message per invalid field", () => {
    const result = registerSchema.safeParse({
      name: "A",
      email: "nope",
      password: "short",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.path[0])).toEqual([
        "name",
        "email",
        "password",
      ]);
    }
  });

  it("limits password length (hashing cost) and requires 10+ characters", () => {
    expect(
      registerSchema.safeParse({ ...valid, password: "x".repeat(129) }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...valid, password: "123456789" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...valid, password: "1234567890" }).success,
    ).toBe(true);
  });
});

describe("loginSchema", () => {
  it("requires an email and a password", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.co", password: "" }).success,
    ).toBe(false);
    expect(loginSchema.safeParse({ email: "bad", password: "x" }).success).toBe(
      false,
    );
    expect(
      loginSchema.safeParse({ email: "a@b.co", password: "x" }).success,
    ).toBe(true);
  });
});

describe("group schemas", () => {
  it("requires name and subject, defaults description", () => {
    expect(groupSchema.safeParse({ name: "ab", subject: "M" }).success).toBe(
      false,
    );
    expect(
      groupSchema.parse({ name: "Calc club", subject: "Math" }).description,
    ).toBe("");
  });

  it("update schema keeps omitted fields undefined and needs one field", () => {
    expect(groupUpdateSchema.parse({ name: "New name" })).toEqual({
      name: "New name",
    });
    expect(groupUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("query parses the mine flag", () => {
    expect(groupQuerySchema.parse({ mine: "true" }).mine).toBe(true);
    expect(groupQuerySchema.parse({}).mine).toBe(false);
    expect(groupQuerySchema.safeParse({ mine: "yes" }).success).toBe(false);
  });
});

describe("materialMetaSchema", () => {
  it("validates title and subject lengths", () => {
    expect(
      materialMetaSchema.safeParse({ title: "ab", subject: "Bio" }).success,
    ).toBe(false);
    expect(
      materialMetaSchema.safeParse({ title: "Cell notes", subject: "B" })
        .success,
    ).toBe(false);
    expect(
      materialMetaSchema.parse({ title: "Cell notes", subject: "Bio" })
        .description,
    ).toBe("");
  });
});

describe("checkFileForUpload (client pre-check)", () => {
  it("accepts allowed types and rejects others, empty and oversized files", () => {
    expect(checkFileForUpload({ name: "notes.PDF", size: 100 })).toBeNull();
    expect(checkFileForUpload({ name: "x.exe", size: 100 })).toMatch(
      /Unsupported/,
    );
    expect(checkFileForUpload({ name: "x.svg", size: 100 })).toMatch(
      /Unsupported/,
    );
    expect(checkFileForUpload({ name: "x.pdf", size: 0 })).toMatch(/empty/);
    expect(
      checkFileForUpload({ name: "x.pdf", size: MAX_UPLOAD_BYTES + 1 }),
    ).toMatch(/larger/);
  });
});

describe("client helpers", () => {
  it("builds query strings without empty values", () => {
    expect(buildQuery({ q: "", page: 2, mine: false, status: "open" })).toBe(
      "?page=2&status=open",
    );
    expect(buildQuery({})).toBe("");
  });

  it("only follows same-site relative redirect targets", () => {
    expect(safeNextPath("/assignments?page=2")).toBe("/assignments?page=2");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });
});
