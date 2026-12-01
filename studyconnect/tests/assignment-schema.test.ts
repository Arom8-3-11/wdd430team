import { describe, expect, it } from "vitest";
import {
  assignmentQuerySchema,
  assignmentSchema,
  assignmentUpdateSchema,
} from "@/lib/validations/assignment";

const valid = {
  title: "Problem set 04",
  description: "Chapters 3 and 4",
  dueDate: "2026-12-01T23:59:00Z",
};

describe("assignmentSchema", () => {
  it("accepts a valid assignment and applies the default status", () => {
    const result = assignmentSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.status).toBe("todo");
  });

  it("trims the title", () => {
    const result = assignmentSchema.safeParse({ ...valid, title: "  Essay  " });
    expect(result.success && result.data.title).toBe("Essay");
  });

  it("defaults the description to an empty string", () => {
    const result = assignmentSchema.safeParse({
      title: valid.title,
      dueDate: valid.dueDate,
    });
    expect(result.success && result.data.description).toBe("");
  });

  it("rejects a title that is too short", () => {
    expect(assignmentSchema.safeParse({ ...valid, title: "ab" }).success).toBe(
      false,
    );
  });

  it("rejects a title longer than 100 characters", () => {
    const title = "a".repeat(101);
    expect(assignmentSchema.safeParse({ ...valid, title }).success).toBe(false);
  });

  it("rejects a description longer than 500 characters", () => {
    const description = "a".repeat(501);
    expect(assignmentSchema.safeParse({ ...valid, description }).success).toBe(
      false,
    );
  });

  it("rejects an invalid due date", () => {
    expect(
      assignmentSchema.safeParse({ ...valid, dueDate: "tomorrow" }).success,
    ).toBe(false);
  });

  it("rejects an unknown status", () => {
    expect(
      assignmentSchema.safeParse({ ...valid, status: "finished" }).success,
    ).toBe(false);
  });
});

describe("assignment course, update and query schemas", () => {
  it("defaults and trims the course, and caps it at 40 characters", () => {
    expect(assignmentSchema.parse(valid).course).toBe("");
    expect(
      assignmentSchema.parse({ ...valid, course: "  MATH 215 " }).course,
    ).toBe("MATH 215");
    expect(
      assignmentSchema.safeParse({ ...valid, course: "x".repeat(41) }).success,
    ).toBe(false);
  });

  it("update schema is partial but never empty", () => {
    expect(assignmentUpdateSchema.parse({ status: "done" })).toEqual({
      status: "done",
    });
    expect(assignmentUpdateSchema.safeParse({}).success).toBe(false);
    expect(assignmentUpdateSchema.safeParse({ status: "x" }).success).toBe(
      false,
    );
  });

  it("query schema applies defaults and rejects unknown sorts/page sizes", () => {
    expect(assignmentQuerySchema.parse({})).toMatchObject({
      status: "all",
      sort: "due-asc",
      page: 1,
      pageSize: 12,
    });
    expect(assignmentQuerySchema.safeParse({ sort: "password" }).success).toBe(
      false,
    );
    expect(assignmentQuerySchema.safeParse({ pageSize: 999 }).success).toBe(
      false,
    );
  });
});
