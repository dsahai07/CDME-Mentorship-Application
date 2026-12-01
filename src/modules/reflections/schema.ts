import { z } from "zod";
import { MAX_QUAD_PHOTOS, photoSchema } from "@/lib/photos";
export const answerSchema = z.object({
  promptId: z.string().cuid(),
  body: z.string().max(10000, "Keep each answer under 10,000 characters."),
});
export const saveSchema = z
  .object({
    reflectionId: z.string().cuid(),
    version: z.number().int().min(0),
    answers: z.array(answerSchema).max(100),
    attachments: z.array(photoSchema).max(MAX_QUAD_PHOTOS).optional(),
  })
  .refine(
    (d) => new Set(d.answers.map((a) => a.promptId)).size === d.answers.length,
    "Duplicate prompts are not allowed.",
  );
export const reviewSchema = z.object({
  reflectionId: z.string().cuid(),
  status: z.enum(["REVIEWED", "FOLLOW_UP", "REOPEN"]),
});
