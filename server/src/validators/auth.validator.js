import { z } from "zod";

const email = z.string().trim().toLowerCase().email();

const password = z.string()
  .min(8)
  .refine(value => Buffer.byteLength(value, "utf8") <= 72, {
    message: "Password must be at most 72 bytes"
  });

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password
}).strict(); // Reject extra fields, such as a requested admin role.

export const loginSchema = z.object({
  email,
  password
}).strict();