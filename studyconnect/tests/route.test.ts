import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { errorResponse } from "@/lib/server/route";
import { ConfigError } from "@/lib/server/config";
import { ApiError } from "@/lib/server/errors";

const request = new Request("http://localhost/api/x", { method: "POST" });

describe("errorResponse", () => {
  it("passes ApiError status, code and message through", async () => {
    const res = errorResponse(new ApiError(403, "FORBIDDEN", "No."), request);
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatchObject({
      code: "FORBIDDEN",
      message: "No.",
    });
  });

  it("turns Zod errors into 422 with per-field details", async () => {
    const error = new ZodError([
      { code: "custom", path: ["title"], message: "Bad", input: "" },
    ]);
    const res = errorResponse(error, request);
    expect(res.status).toBe(422);
    expect((await res.json()).error.details).toEqual([
      { field: "title", message: "Bad" },
    ]);
  });

  it("maps duplicate-key errors to 409", () => {
    expect(
      errorResponse(Object.assign(new Error("dup"), { code: 11000 }), request)
        .status,
    ).toBe(409);
  });

  it("reports missing config as 503 without leaking details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = errorResponse(
      new ConfigError("MONGODB_URI is not set"),
      request,
    );
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain("MONGODB_URI");
  });

  it("hides unexpected error internals behind a generic 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = errorResponse(new Error("secret stack detail"), request);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret");
  });
});
