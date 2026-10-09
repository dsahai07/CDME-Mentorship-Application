import { z } from "zod";
export const divisionSchema = z.object({
  id: z.string().cuid().optional(),
  name: z.string().trim().min(1).max(100),
  description: z.string().max(1000).default(""),
  isActive: z.boolean().default(true),
});
export const memberSchema = z.object({
  divisionId: z.string().cuid(),
  userId: z.string().cuid(),
  remove: z.boolean().default(false),
});
