import type { AssignmentDTO } from "@/lib/shared/types";
import { ObjectId, type Filter } from "mongodb";
import { pageMeta, skipFor } from "@/lib/server/pagination";
import { collections, escapeRegex, type AssignmentDoc } from "@/lib/server/db";
import { conflict, notFound, isDuplicateKeyError } from "@/lib/server/errors";
import type {
  AssignmentInput,
  AssignmentQuery,
  AssignmentUpdateInput,
} from "@/lib/validations/assignment";

export const toAssignmentDTO = (doc: AssignmentDoc): AssignmentDTO => ({
  id: doc._id.toHexString(),
  title: doc.title,
  description: doc.description,
  course: doc.course,
  dueDate: doc.dueDate.toISOString(),
  status: doc.status,
});

const dedupeKey = (title: string, course: string, dueDate: Date) =>
  [title.toLowerCase(), course.toLowerCase(), dueDate.toISOString()].join("|");

const DUPLICATE = () =>
  conflict(
    "DUPLICATE_ASSIGNMENT",
    "You already have an assignment with the same title, course and due date.",
  );

function buildFilter(
  ownerId: ObjectId,
  query: Pick<AssignmentQuery, "status"> &
    Partial<Pick<AssignmentQuery, "q" | "course">>,
  now: Date,
): Filter<AssignmentDoc> {
  const filter: Filter<AssignmentDoc> = { ownerId };

  switch (query.status) {
    case "open":
      filter.status = { $ne: "done" };
      break;
    case "pending":
      filter.status = { $ne: "done" };
      filter.dueDate = { $gte: now };
      break;
    case "overdue":
      filter.status = { $ne: "done" };
      filter.dueDate = { $lt: now };
      break;
    case "completed":
      filter.status = "done";
      break;
  }

  if (query.course) {
    filter.course = {
      $regex: `^${escapeRegex(query.course)}$`,
      $options: "i",
    };
  }

  if (query.q) {
    const rx = { $regex: escapeRegex(query.q), $options: "i" };
    filter.$or = [{ title: rx }, { description: rx }, { course: rx }];
  }

  return filter;
}

const SORTS = {
  "due-asc": { dueDate: 1, _id: 1 },
  "due-desc": { dueDate: -1, _id: -1 },
  recent: { createdAt: -1, _id: -1 },
  title: { title: 1, _id: 1 },
} as const;

export async function listAssignments(
  ownerId: ObjectId,
  query: AssignmentQuery,
) {
  const { assignments } = await collections();
  const filter = buildFilter(ownerId, query, new Date());

  const [items, total] = await Promise.all([
    assignments
      .find(filter)
      .sort(SORTS[query.sort])
      .skip(skipFor(query.page, query.pageSize))
      .limit(query.pageSize)
      .toArray(),
    assignments.countDocuments(filter),
  ]);

  return {
    items: items.map(toAssignmentDTO),
    meta: pageMeta(query.page, query.pageSize, total),
  };
}

export async function summarizeForOwner(ownerId: ObjectId) {
  const { assignments } = await collections();
  const now = new Date();
  const count = (status: AssignmentQuery["status"]) =>
    assignments.countDocuments(buildFilter(ownerId, { status }, now));

  const [total, pending, overdue, completed] = await Promise.all([
    count("all"),
    count("pending"),
    count("overdue"),
    count("completed"),
  ]);

  return {
    total,
    pending,
    overdue,
    completed,
    completionRate: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

export async function listCourses(ownerId: ObjectId) {
  const { assignments } = await collections();
  const courses = await assignments.distinct("course", { ownerId });
  return courses
    .filter((c): c is string => typeof c === "string" && c !== "")
    .sort();
}

export async function createAssignment(
  ownerId: ObjectId,
  input: AssignmentInput,
) {
  const { assignments } = await collections();
  const now = new Date();
  const dueDate = new Date(input.dueDate);
  const doc: AssignmentDoc = {
    _id: new ObjectId(),
    ownerId,
    title: input.title,
    description: input.description,
    course: input.course,
    dueDate,
    status: input.status,
    dedupeKey: dedupeKey(input.title, input.course, dueDate),
    createdAt: now,
    updatedAt: now,
  };

  try {
    await assignments.insertOne(doc);
  } catch (error) {
    if (isDuplicateKeyError(error)) throw DUPLICATE();
    throw error;
  }

  return toAssignmentDTO(doc);
}

/** The owner id is part of every filter, so another user's id always 404s. */
export async function getAssignment(ownerId: ObjectId, id: ObjectId) {
  const { assignments } = await collections();
  const doc = await assignments.findOne({ _id: id, ownerId });
  if (!doc) throw notFound("Assignment");
  return toAssignmentDTO(doc);
}

export async function updateAssignment(
  ownerId: ObjectId,
  id: ObjectId,
  input: AssignmentUpdateInput,
) {
  const { assignments } = await collections();
  const current = await assignments.findOne({ _id: id, ownerId });
  if (!current) throw notFound("Assignment");

  const title = input.title ?? current.title;
  const course = input.course ?? current.course;
  const dueDate = input.dueDate ? new Date(input.dueDate) : current.dueDate;

  const set: Partial<AssignmentDoc> = {
    title,
    course,
    dueDate,
    description: input.description ?? current.description,
    status: input.status ?? current.status,
    dedupeKey: dedupeKey(title, course, dueDate),
    updatedAt: new Date(),
  };

  try {
    const updated = await assignments.findOneAndUpdate(
      { _id: id, ownerId },
      { $set: set },
      { returnDocument: "after" },
    );
    if (!updated) throw notFound("Assignment");
    return toAssignmentDTO(updated);
  } catch (error) {
    if (isDuplicateKeyError(error)) throw DUPLICATE();
    throw error;
  }
}

export async function deleteAssignment(ownerId: ObjectId, id: ObjectId) {
  const { assignments } = await collections();
  const result = await assignments.deleteOne({ _id: id, ownerId });
  if (result.deletedCount === 0) throw notFound("Assignment");
}
