import { z } from "zod";
export const promptSchema = z.object({
  id: z.string().cuid().optional(),
  key: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .max(80),
  label: z.string().trim().min(1).max(180),
  helpText: z.string().max(500).default(""),
  sortOrder: z.coerce.number().int().min(1).max(100),
  isActive: z.boolean().default(true),
});
