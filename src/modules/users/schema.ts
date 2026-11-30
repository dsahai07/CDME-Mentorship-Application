import { z } from "zod";
export const userSchema = z.object({
  id: z.string().cuid().optional(),
  email: z.email().transform((v) => v.trim().toLowerCase()),
  name: z.string().trim().min(1).max(120),
  jobTitle: z.string().trim().max(150).default(""),
  role: z.enum([
    "STUDENT",
    "MANAGER",
    "ADMIN",
    "MANAGEMENT_ADMIN",
    "RESEARCHER",
  ]),
  isActive: z.boolean().default(true),
});
export const identitySchema = z.object({
  oid: z.string().min(1),
  email: z.email().transform((v) => v.toLowerCase()),
  name: z.string().min(1),
});
