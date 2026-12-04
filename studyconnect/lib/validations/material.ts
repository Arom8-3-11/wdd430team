import { z } from "zod";
import {
  booleanFlag,
  paginationFields,
  searchField,
} from "@/lib/validations/common";

export const materialMetaSchema = z.object({
  title: z
    .string("Title is required.")
    .trim()
    .min(3, "Title must have at least 3 characters.")
    .max(100, "Title must have at most 100 characters."),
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
  notes: z
    .string()
    .trim()
    .max(5000, "Notes must have at most 5000 characters.")
    .default(""),
});

export const materialUpdateSchema = z
  .object({
    title: materialMetaSchema.shape.title.optional(),
    subject: materialMetaSchema.shape.subject.optional(),
    description: materialMetaSchema.shape.description.unwrap().optional(),
    notes: materialMetaSchema.shape.notes.unwrap().optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  });

export const materialQuerySchema = z.object({
  q: searchField,
  subject: searchField,
  mine: booleanFlag,
  ...paginationFields,
});

export type MaterialMetaInput = z.infer<typeof materialMetaSchema>;
export type MaterialUpdateInput = z.infer<typeof materialUpdateSchema>;
export type MaterialQuery = z.infer<typeof materialQuerySchema>;
