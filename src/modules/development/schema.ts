import { z } from "zod";
import {
  draftSchema,
  evaluationSchema,
  goalSchema,
  selfAssessmentSchema,
} from "@/components/demo/data";
export const developmentSchema = z.object({
  goals: z.array(goalSchema).max(500).default([]),
  selfAssessments: z
    .record(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), selfAssessmentSchema)
    .default({}),
  evaluationDrafts: z
    .record(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), draftSchema)
    .default({}),
  evaluations: z.array(evaluationSchema).max(500).default([]),
});
export type Development = z.infer<typeof developmentSchema>;
export const emptyDevelopment = (): Development => ({
  goals: [],
  selfAssessments: {},
  evaluationDrafts: {},
  evaluations: [],
});
export const researchQuery = z.object({
  year: z.coerce
    .number()
    .int()
    .refine((y) => y === 0 || (y >= 2000 && y <= 2100)),
  feature: z.enum(["quads", "goals", "evaluations"]),
});
