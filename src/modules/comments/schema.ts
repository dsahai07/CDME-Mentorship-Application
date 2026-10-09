import { z } from "zod";
export const commentSchema = z.object({
  reflectionId: z.string().cuid(),
  promptId: z.string().cuid().nullable().default(null),
  parentId: z.string().cuid().nullable().default(null),
  body: z.string().trim().min(1, "Write a comment first.").max(5000),
  visibility: z.enum(["SHARED", "MANAGER_ONLY"]).default("SHARED"),
});
export const editSchema = z.object({
  id: z.string().cuid(),
  body: z.string().trim().min(1).max(5000).nullable(),
});
