import { z } from "zod";
import { paginationFields, searchField } from "@/lib/validations/common";

export const ASSIGNMENT_STATUSES = ["todo", "in-progress", "done"] as const;

/** Filters on the *derived* state (overdue is never stored). */
export const ASSIGNMENT_STATUS_FILTERS = [
  "all",
  "open",
  "pending",
  "overdue",
  "completed",
] as const;

export const ASSIGNMENT_SORTS = [
  "due-asc",
  "due-desc",
  "recent",
  "title",
] as const;

const title = z
  .string("Title is required.")
  .trim()
  .min(3, "Title must have at least 3 characters.")
  .max(100, "Title must have at most 100 characters.");

const course = z
  .string()
  .trim()
  .max(40, "Course must have at most 40 characters.");

const description = z
  .string()
  .trim()
  .max(500, "Description must have at most 500 characters.");

const dueDate = z
  .string("Due date is required.")
  .datetime({ offset: true, message: "Due date must be a valid ISO date." });

export const assignmentSchema = z.object({
  title,
  course: course.default(""),
  description: description.default(""),
  dueDate,
  status: z.enum(ASSIGNMENT_STATUSES).default("todo"),
});

/** PATCH body: every field optional, but at least one must be present. */
export const assignmentUpdateSchema = z
  .object({
    title: title.optional(),
    course: course.optional(),
    description: description.optional(),
    dueDate: dueDate.optional(),
    status: z.enum(ASSIGNMENT_STATUSES).optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  });

export const assignmentQuerySchema = z.object({
  q: searchField,
  course: searchField,
  status: z.enum(ASSIGNMENT_STATUS_FILTERS).default("all"),
  sort: z.enum(ASSIGNMENT_SORTS).default("due-asc"),
  ...paginationFields,
});

export type AssignmentInput = z.infer<typeof assignmentSchema>;
export type AssignmentUpdateInput = z.infer<typeof assignmentUpdateSchema>;
export type AssignmentQuery = z.infer<typeof assignmentQuerySchema>;
