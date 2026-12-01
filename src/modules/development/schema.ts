import { z } from "zod";
import { academicYear } from "@/lib/academic-year";
import {
  draftSchema,
  evaluationSchema,
  goalSchema,
  schoolYearPeriod,
  selfAssessmentSchema,
} from "@/components/demo/data";
export const developmentSchema = z.object({
  goals: z.array(goalSchema).max(500).default([]),
  selfAssessments: z
    .record(schoolYearPeriod, selfAssessmentSchema)
    .default({}),
  evaluationDrafts: z
    .record(schoolYearPeriod, draftSchema)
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
export const researchDashboardQuery = z.object({
  year: z.coerce
    .number()
    .int()
    .min(2000)
    .max(2100)
    .default(() => academicYear()),
  team: z.string().max(120).optional().default(""),
});
