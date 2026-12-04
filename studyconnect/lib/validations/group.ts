import { z } from "zod";
import {
  booleanFlag,
  paginationFields,
  searchField,
} from "@/lib/validations/common";

export const groupSchema = z.object({
  name: z
    .string("Name is required.")
    .trim()
    .min(3, "Name must have at least 3 characters.")
    .max(80, "Name must have at most 80 characters."),
  subject: z
    .string("Subject is required.")
    .trim()
    .min(2, "Subject must have at least 2 characters.")
    .max(60, "Subject must have at most 60 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Description must have at most 500 characters.")
    .default(""),
});

export const groupUpdateSchema = z
  .object({
    name: groupSchema.shape.name.optional(),
    subject: groupSchema.shape.subject.optional(),
    description: groupSchema.shape.description.unwrap().optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  });

export const groupQuerySchema = z.object({
  q: searchField,
  subject: searchField,
  mine: booleanFlag,
  ...paginationFields,
});

export type GroupInput = z.infer<typeof groupSchema>;
export type GroupUpdateInput = z.infer<typeof groupUpdateSchema>;
export type GroupQuery = z.infer<typeof groupQuerySchema>;
