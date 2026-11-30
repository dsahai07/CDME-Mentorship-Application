import { z } from "zod";

export const STORAGE_KEY = "cdme-prism-demo-v1";
export const quadFields = [
  {
    key: "objectives",
    title: "Objectives",
    hint: "What are you working toward? Define the purpose and desired outcome.",
  },
  {
    key: "accomplishments",
    title: "Accomplishments",
    hint: "What moved forward? Include results, milestones, and evidence.",
  },
  {
    key: "nextSteps",
    title: "Next steps",
    hint: "What will you do next? Include priorities and upcoming milestones.",
  },
  {
    key: "challenges",
    title: "Challenges",
    hint: "What is getting in the way? Describe the support you need.",
  },
] as const;
export const criteria = [
  "Work quality",
  "Technical skills",
  "Communication & teamwork",
  "Initiative & reliability",
] as const;
const text = z.string().max(10000);
const date = z.iso.date();
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const quadSchema = z.object({
  project: text,
  objectives: text,
  accomplishments: text,
  nextSteps: text,
  challenges: text,
  status: z.enum(["Draft", "Submitted", "Reviewed"]),
  feedback: text,
  updatedAt: z.string(),
});
const goalSchema = z.object({
  id: z.string(),
  title: text,
  measure: text,
  attainable: text,
  relevant: text,
  due: date,
  progress: z.number().int().min(0).max(100),
  notes: text,
});
const ratingsSchema = z.array(z.number().int().min(1).max(5)).length(4);
const selfAssessmentSchema = z
  .object({
    ratings: z.array(z.number().int().min(1).max(5).nullable()).length(4),
    submittedAt: z.iso.datetime().nullable(),
  })
  .refine(
    (assessment) =>
      !assessment.submittedAt ||
      assessment.ratings.every((rating) => rating !== null),
  );
const draftSchema = z.object({
  ratings: ratingsSchema,
  strengths: text,
  improvement: text,
  nextSteps: text,
});
const evaluationSchema = draftSchema.extend({
  selfAssessment: z
    .object({
      ratings: ratingsSchema,
      submittedAt: z.iso.datetime(),
    })
    .optional(),
  id: z.string(),
  period: month,
  publishedAt: z.iso.datetime(),
  reviewer: z.string(),
  accomplishments: text,
  goals: z.array(z.object({ title: text, progress: z.number() })),
});
export const demoSchema = z.object({
  version: z.literal(1),
  students: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        title: z.string(),
        division: z.string(),
        mentor: z.string(),
        quads: z.record(month, quadSchema),
        goals: z.array(goalSchema),
        evaluationDrafts: z.record(month, draftSchema),
        selfAssessments: z.record(month, selfAssessmentSchema).default({}),
        evaluations: z.array(evaluationSchema),
      }),
    )
    .min(1),
});
export type DemoData = z.infer<typeof demoSchema>;
export type Student = DemoData["students"][number];
export type Quad = z.infer<typeof quadSchema>;
export type Goal = z.infer<typeof goalSchema>;
export type EvaluationDraft = z.infer<typeof draftSchema>;
export const blankSelfAssessment = (): z.infer<
  typeof selfAssessmentSchema
> => ({
  ratings: [null, null, null, null],
  submittedAt: null,
});
export function currentPeriod() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
}
export function monthLabel(period: string) {
  return new Date(`${period}-15T12:00:00`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}
export const blankQuad = (): Quad => ({
  project: "",
  objectives: "",
  accomplishments: "",
  nextSteps: "",
  challenges: "",
  feedback: "",
  status: "Draft",
  updatedAt: "",
});
export const blankEvaluation = (): EvaluationDraft => ({
  ratings: [3, 3, 3, 3],
  strengths: "",
  improvement: "",
  nextSteps: "",
});
export function createDemoData(): DemoData {
  const period = currentPeriod();
  return {
    version: 1,
    students: [
      {
        id: "alex",
        name: "Alex Rivera",
        title: "Student Manufacturing Engineer",
        division: "Additive Manufacturing",
        mentor: "Jordan Ellis",
        quads: {
          [period]: {
            project: "Lightweight tooling for additive manufacturing",
            objectives:
              "Develop a repeatable print process for a lightweight tooling fixture. Reduce material use by 15% while maintaining dimensional accuracy.",
            accomplishments:
              "Completed three prototype builds and documented dimensional measurements. The latest fixture uses 12% less material than the baseline.",
            nextSteps:
              "Run two validation builds, compare surface finish, and present the recommended print settings at the next team check-in.",
            challenges:
              "Need mentor input on tolerance limits and a reserved inspection slot for the final validation builds.",
            status: "Draft",
            feedback: "",
            updatedAt: "",
          },
        },
        goals: [
          {
            id: "alex-goal-1",
            title: "Validate the lightweight fixture",
            measure:
              "Complete five builds with dimensional deviation below 0.2 mm.",
            attainable:
              "Use the existing printer and two scheduled inspection sessions.",
            relevant: "Supports the team's material reduction project.",
            due: `${period}-28`,
            progress: 60,
            notes: "Three of five builds complete; measurements logged.",
          },
          {
            id: "alex-goal-2",
            title: "Lead a project progress update",
            measure:
              "Deliver one 10-minute presentation with results and next steps.",
            attainable: "Rehearse with Jordan during our weekly check-in.",
            relevant: "Build confidence communicating technical results.",
            due: `${period}-25`,
            progress: 25,
            notes: "Outline drafted; collecting prototype photographs.",
          },
        ],
        evaluationDrafts: {},
        selfAssessments: {},
        evaluations: [],
      },
      {
        id: "sam",
        name: "Sam Patel",
        title: "Student Research Assistant",
        division: "Advanced Manufacturing",
        mentor: "Jordan Ellis",
        quads: {
          [period]: {
            project: "Inspection workflow improvement",
            objectives:
              "Create a consistent inspection checklist for incoming machined parts.",
            accomplishments:
              "Piloted the checklist on 20 parts and resolved two documentation gaps.",
            nextSteps:
              "Train a second operator and measure inspection time on the next batch.",
            challenges: "Need agreement on the required photo documentation.",
            status: "Submitted",
            feedback: "",
            updatedAt: "",
          },
        },
        goals: [
          {
            id: "sam-goal-1",
            title: "Pilot a repeatable inspection checklist",
            measure: "Inspect 20 parts and record every required measurement.",
            attainable: "Use the inspection station during assigned lab hours.",
            relevant: "Improves traceability and reduces missed measurements.",
            due: `${period}-20`,
            progress: 100,
            notes: "All 20 records reviewed with Jordan.",
          },
        ],
        evaluationDrafts: {},
        selfAssessments: {},
        evaluations: [],
      },
    ],
  };
}
