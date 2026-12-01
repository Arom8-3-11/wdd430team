import { z } from "zod";

export const emailField = z
  .string("Email is required.")
  .trim()
  .toLowerCase()
  .max(254, "Email must have at most 254 characters.")
  .pipe(z.email("Enter a valid email address."));

export const nameField = z
  .string("Name is required.")
  .trim()
  .min(2, "Name must have at least 2 characters.")
  .max(60, "Name must have at most 60 characters.");

export const registerSchema = z.object({
  name: nameField,
  email: emailField,
  password: z
    .string("Password is required.")
    .min(10, "Password must have at least 10 characters.")
    .max(128, "Password must have at most 128 characters."),
});

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string("Password is required.")
    .min(1, "Password is required.")
    .max(128),
});

export const profileSchema = z.object({ name: nameField });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
