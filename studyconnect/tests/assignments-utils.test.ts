import { describe, expect, it } from "vitest";
import {
  fromLocalInputValue,
  getDashboardGroups,
  getDisplayStatus,
  getDueLabel,
  toLocalInputValue,
  type Assignment,
} from "@/lib/assignments";

// Local-time dates so the tests don't depend on the machine's time zone.
const now = new Date(2026, 10, 26, 12, 0).getTime();
const at = (day: number, hour = 12) =>
  new Date(2026, 10, day, hour).toISOString();

function make(overrides: Partial<Assignment>): Assignment {
  return {
    id: "a",
    title: "Task",
    description: "",
    course: "",
    dueDate: at(30),
    status: "todo",
    ...overrides,
  };
}

describe("getDisplayStatus", () => {
  it("is completed when done, even if the due date has passed", () => {
    expect(
      getDisplayStatus(make({ status: "done", dueDate: at(1) }), now),
    ).toBe("completed");
  });

  it("is overdue when not done and the due date has passed", () => {
    expect(getDisplayStatus(make({ dueDate: at(25) }), now)).toBe("overdue");
    expect(
      getDisplayStatus(
        make({ status: "in-progress", dueDate: at(26, 9) }),
        now,
      ),
    ).toBe("overdue");
  });

  it("is pending when not done and due in the future", () => {
    expect(getDisplayStatus(make({ dueDate: at(26, 18) }), now)).toBe(
      "pending",
    );
  });
});

describe("getDueLabel", () => {
  it("describes days relative to today", () => {
    expect(getDueLabel(make({ dueDate: at(26, 18) }), now)).toBe("Due today");
    expect(getDueLabel(make({ dueDate: at(27) }), now)).toBe("Due tomorrow");
    expect(getDueLabel(make({ dueDate: at(30) }), now)).toBe("Due in 4 days");
    expect(getDueLabel(make({ dueDate: at(25) }), now)).toBe("1 day overdue");
    expect(getDueLabel(make({ dueDate: at(23) }), now)).toBe("3 days overdue");
    expect(getDueLabel(make({ dueDate: at(26, 9) }), now)).toBe(
      "Was due earlier today",
    );
    expect(getDueLabel(make({ status: "done" }), now)).toBe("Completed");
  });
});

describe("dashboard grouping", () => {
  it("splits open work into needs-attention and upcoming, soonest first", () => {
    const list = [
      make({ id: "far", dueDate: at(30) }),
      make({ id: "late", dueDate: at(20) }),
      make({ id: "today", dueDate: at(26, 18) }),
      make({ id: "soon", dueDate: at(29) }),
      make({ id: "done", status: "done", dueDate: at(20) }),
    ];
    const { needsAttention, upcoming } = getDashboardGroups(list, now);
    expect(needsAttention.map((a) => a.id)).toEqual(["late", "today"]);
    expect(upcoming.map((a) => a.id)).toEqual(["soon", "far"]);
  });
});

describe("local date input helpers", () => {
  it("round-trips a datetime-local value", () => {
    const iso = fromLocalInputValue("2026-12-01T09:30");
    expect(toLocalInputValue(iso)).toBe("2026-12-01T09:30");
  });

  it("returns empty strings for invalid input", () => {
    expect(fromLocalInputValue("")).toBe("");
    expect(fromLocalInputValue("nope")).toBe("");
    expect(toLocalInputValue("nope")).toBe("");
  });
});
