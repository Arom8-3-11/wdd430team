import type { AssignmentDTO, AssignmentSummaryDTO } from "@/lib/shared/types";

/** Raw status stored with an assignment. */
export type AssignmentStatus = AssignmentDTO["status"];

/**
 * Status shown to the student. "overdue" is never stored: it is derived from
 * the due date, so it can't go stale.
 */
export type DisplayStatus = "pending" | "completed" | "overdue";

export type StatusFilter = DisplayStatus | "all";

export type Assignment = AssignmentDTO;

export type AssignmentSummary = AssignmentSummaryDTO;

const MS_PER_DAY = 86_400_000;

/** Whole calendar days from `now` to the due date (negative = in the past). */
export function calendarDayDiff(dueDate: string, now: number): number {
  const due = new Date(dueDate);
  const today = new Date(now);
  const dueDay = new Date(
    due.getFullYear(),
    due.getMonth(),
    due.getDate(),
  ).getTime();
  const todayDay = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();

  return Math.round((dueDay - todayDay) / MS_PER_DAY);
}

export function getDisplayStatus(
  assignment: Pick<Assignment, "status" | "dueDate">,
  now: number,
): DisplayStatus {
  if (assignment.status === "done") return "completed";

  return new Date(assignment.dueDate).getTime() < now ? "overdue" : "pending";
}

/** Short human phrase such as "Due tomorrow" or "3 days overdue". */
export function getDueLabel(
  assignment: Pick<Assignment, "status" | "dueDate">,
  now: number,
): string {
  const status = getDisplayStatus(assignment, now);

  if (status === "completed") return "Completed";

  const days = calendarDayDiff(assignment.dueDate, now);

  if (status === "overdue") {
    if (days === 0) return "Was due earlier today";

    const late = Math.abs(days);
    return `${late} ${late === 1 ? "day" : "days"} overdue`;
  }

  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";

  return `Due in ${days} days`;
}

const dueDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDueDate(dueDate: string): string {
  const date = new Date(dueDate);

  return Number.isNaN(date.getTime())
    ? "No due date"
    : dueDateFormatter.format(date);
}

/**
 * Splits open work for the dashboard: what needs action now (overdue, or due
 * today/tomorrow) and what is coming up after that.
 */
export function getDashboardGroups(
  assignments: readonly Assignment[],
  now: number,
) {
  const open = assignments
    .filter((a) => getDisplayStatus(a, now) !== "completed")
    .sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));

  const needsAttention = open.filter(
    (a) =>
      getDisplayStatus(a, now) === "overdue" ||
      calendarDayDiff(a.dueDate, now) <= 1,
  );
  const upcoming = open.filter((a) => !needsAttention.includes(a));

  return { needsAttention, upcoming };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO string -> value for `<input type="datetime-local">` (local time). */
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** `datetime-local` value (local time) -> ISO string, or "" if invalid. */
export function fromLocalInputValue(value: string): string {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
}
