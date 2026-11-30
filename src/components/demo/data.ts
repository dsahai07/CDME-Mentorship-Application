import { z } from "zod";
import {
  academicYear,
  defaultPeriodForYear,
  parseSchoolYear,
  schoolYearKey,
} from "@/lib/academic-year";

export const STORAGE_KEY = "cdme-prism-demo-v1";
export const cdmeTeams = [
  "Additive Manufacturing",
  "MELD",
  "Cybersecurity",
  "M4",
] as const;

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

export const coreCompetencies = [
  {
    name: "Communication",
    description:
      "Conveys technical findings, test data, and project updates clearly across quad charts, documentation, and team briefings.",
  },
  {
    name: "Engineering Habits of Mind",
    description:
      "Applies systems thinking, iterative prototyping, root-cause troubleshooting, and safety/quality rigor to hands-on lab and project work.",
  },
  {
    name: "Financial Competency",
    description:
      "Understands project budgets, material and tooling costs, equipment utilization, and resource trade-offs when planning engineering tasks.",
  },
  {
    name: "Leadership",
    description:
      "Takes initiative, mentors newer peers, models lab accountability, and drives tasks forward proactively.",
  },
  {
    name: "Teamwork",
    description:
      "Collaborates respectfully across disciplines, shares lab equipment responsibly, and integrates feedback from mentors and peers.",
  },
  {
    name: "Multi-Disciplinary Problem-Solving",
    description:
      "Connects manufacturing, software, testing, and operational perspectives to resolve complex, open-ended CDME challenges.",
  },
  {
    name: "Project Management",
    description:
      "Defines realistic milestones, manages schedules and dependencies, surfaces risks early, and delivers commitments on time.",
  },
] as const;

export const criteria = coreCompetencies.map((c) => c.name);
export const sevenCriteria = criteria;

export const ratingLevels = [
  { value: 1, label: "1 - Novice / No Opportunity", short: "Novice" },
  { value: 2, label: "2 - Developing", short: "Developing" },
  { value: 3, label: "3 - Proficient", short: "Proficient" },
  { value: 4, label: "4 - Master", short: "Master" },
] as const;

const text = z.string().max(10000);
const date = z.iso.date();
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const schoolYearPeriod = z
  .string()
  .regex(/^(\d{4}-(0[1-9]|1[0-2])|\d{4}-\d{4})$/);
const schoolYearString = z.string().regex(/^\d{4}-\d{4}$/);
export const reviewSchema = z.object({
  reviewer: text,
  role: z.enum(["Manager", "Admin"]),
  at: z.iso.datetime(),
  status: z.enum(["Approved", "Follow-up"]),
  comment: text.default(""),
});
export const photoSchema = z.object({
  id: z.string(),
  name: z.string().max(200),
  data: z
    .string()
    .max(700000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/),
});
export const noteSchema = z.object({
  id: z.string(),
  at: z.iso.datetime(),
  text,
  photos: z.array(photoSchema).max(3).default([]),
});
const goalOriginalSchema = z.object({
  title: text,
  measure: text,
  attainable: text,
  relevant: text,
  due: date,
  milestones: text.optional(),
  academicYear: z.number().int().min(2000).max(2100).nullable().optional(),
});
const quadSchema = z.object({
  project: text,
  objectives: text,
  learned: text.optional(),
  historicalAnswers: z
    .array(z.object({ key: z.string(), label: z.string(), body: text }))
    .optional(),
  accomplishments: text,
  nextSteps: text,
  challenges: text,
  status: z.enum(["Draft", "Submitted", "Reviewed"]),
  feedback: text,
  updatedAt: z.string(),
  submittedAt: z.iso.datetime().optional(),
  original: z
    .object({
      project: text,
      objectives: text,
      accomplishments: text,
      nextSteps: text,
      challenges: text,
    })
    .optional(),
  reviews: z.array(reviewSchema).optional(),
  comments: z
    .array(z.object({ reviewer: text, at: z.iso.datetime(), text }))
    .optional(),
  adminNotes: z
    .array(z.object({ author: text, at: z.iso.datetime(), text }))
    .optional(),
});
export const goalSchema = z.object({
  id: z.string(),
  title: text,
  measure: text,
  attainable: text,
  relevant: text,
  due: date,
  progress: z.number().int().min(0).max(100),
  notes: text,
  academicYear: z.number().int().min(2000).max(2100).nullable().optional(),
  milestones: text.optional(),
  original: goalOriginalSchema.optional(),
  progressNotes: z.array(noteSchema).max(500).optional(),
  reviews: z.array(reviewSchema).optional(),
});
const ratingsSchema = z.array(z.number().int().min(1).max(5)).min(4).max(7);
export const selfAssessmentSchema = z
  .object({
    ratings: z
      .array(z.number().int().min(1).max(5).nullable())
      .min(4)
      .max(7),
    submittedAt: z.iso.datetime().nullable(),
    comments: text.optional(),
    schoolYear: schoolYearString.optional(),
  })
  .refine(
    (assessment) =>
      !assessment.submittedAt ||
      assessment.ratings.every((rating) => rating !== null),
  );
export const draftSchema = z.object({
  ratings: ratingsSchema,
  strengths: text,
  improvement: text,
  nextSteps: text,
  schoolYear: schoolYearString.optional(),
});
export const outlookMeetingSchema = z.object({
  scheduledAt: z.iso.datetime(),
  timeSlot: text,
  locationOrLink: text,
  organizer: text,
  status: z.enum(["Scheduled", "Completed"]),
});
export const calibrationSchema = z.object({
  calibratedAt: z.iso.datetime().optional(),
  managerSigned: z.boolean().default(false),
  managerSignedAt: z.iso.datetime().optional(),
  studentSigned: z.boolean().default(false),
  studentSignedAt: z.iso.datetime().optional(),
  continueNextSemester: z.boolean().default(true),
  continuationNotes: text.default(""),
});
export const evaluationSchema = draftSchema.extend({
  selfAssessment: z
    .object({
      ratings: ratingsSchema,
      submittedAt: z.iso.datetime(),
      comments: text.optional(),
    })
    .optional(),
  id: z.string(),
  period: month,
  publishedAt: z.iso.datetime(),
  reviewer: z.string(),
  academicYear: z.number().int().optional(),
  schoolYear: schoolYearString.optional(),
  reviews: z.array(reviewSchema).optional(),
  accomplishments: text,
  goals: z.array(z.object({ title: text, progress: z.number() })),
  outlookMeeting: outlookMeetingSchema.optional(),
  calibration: calibrationSchema.optional(),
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
        reporteeType: z.enum(["Primary", "Secondary"]).optional(),
        competenceBaseline: z.array(z.number().min(1).max(4)).optional(),
        quads: z.record(month, quadSchema),
        goals: z.array(goalSchema),
        evaluationDrafts: z.record(schoolYearPeriod, draftSchema),
        selfAssessments: z
          .record(schoolYearPeriod, selfAssessmentSchema)
          .default({}),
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
  ratings: [null, null, null, null, null, null, null],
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
function offsetPeriod(period: string, deltaMonths: number) {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 15));
  return d.toISOString().slice(0, 7);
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
  ratings: [3, 3, 3, 3, 3, 3, 3],
  strengths: "",
  improvement: "",
  nextSteps: "",
});

export function normalizeRatings(
  ratings: readonly (number | null)[] | undefined,
  fallback: number | null = 3,
): (number | null)[] {
  return criteria.map((_, i) => ratings?.[i] ?? fallback);
}

export function getYearEvaluationState(student: Student, year: number) {
  const syKey = schoolYearKey(year);
  const selfEntry =
    (student.selfAssessments[syKey]
      ? ([syKey, student.selfAssessments[syKey]] as const)
      : undefined) ??
    Object.entries(student.selfAssessments).find(
      ([k]) => parseSchoolYear(k) === year,
    );
  const draftEntry =
    (student.evaluationDrafts[syKey]
      ? ([syKey, student.evaluationDrafts[syKey]] as const)
      : undefined) ??
    Object.entries(student.evaluationDrafts).find(
      ([k]) => parseSchoolYear(k) === year,
    );
  const publishedEvaluation = student.evaluations.find(
    (e) =>
      (e.academicYear ?? parseSchoolYear(e.schoolYear ?? e.period)) === year,
  );
  return {
    academicYear: year,
    schoolYear: syKey,
    storageKey: selfEntry?.[0] ?? draftEntry?.[0] ?? syKey,
    periodFallback: defaultPeriodForYear(year),
    selfAssessmentKey: selfEntry?.[0],
    selfAssessment: selfEntry?.[1],
    draftKey: draftEntry?.[0],
    draft: draftEntry?.[1],
    publishedEvaluation,
    hasStarted: Boolean(
      selfEntry || draftEntry || publishedEvaluation,
    ),
  };
}

function buildPastQuads(
  current: string,
  count: number,
  project: string,
  mentor: string,
  challenge: string,
): Record<string, Quad> {
  const out: Record<string, Quad> = {};
  for (let i = 1; i <= count; i++) {
    const m = offsetPeriod(current, -i);
    out[m] = {
      project,
      objectives: `Deliver scheduled ${project.toLowerCase()} milestones and log verification metrics.`,
      accomplishments: `Completed phase ${count - i + 1} tasks on schedule and shared calibration summary with team.`,
      nextSteps: `Prepare phase ${count - i + 2} documentation and peer review.`,
      challenges: i === 1 ? challenge : "No active blockers for this period.",
      status: "Reviewed",
      feedback:
        i === 1
          ? "Strong momentum and clear measurement records. Let's resolve the tooling slot during Tuesday's standup."
          : "Consistent progress. Keep logging repeatable metrics.",
      updatedAt: `${m}-25T15:00:00.000Z`,
      submittedAt: `${m}-24T16:30:00.000Z`,
      reviews: [
        {
          reviewer: mentor,
          role: "Manager",
          at: `${m}-26T14:00:00.000Z`,
          status: "Approved",
          comment:
            i === 1
              ? "Strong momentum and clear measurement records."
              : "Reviewed and approved.",
        },
      ],
      comments:
        i === 1
          ? [
              {
                reviewer: `${mentor} (Manager)`,
                at: `${m}-26T14:00:00.000Z`,
                text: "Great precision on the baseline measurements. Let's review your tolerance budget next week.",
              },
            ]
          : undefined,
    };
  }
  return out;
}

export function createDemoData(): DemoData {
  const period = currentPeriod();
  const prev1 = offsetPeriod(period, -1);
  const curYear = academicYear(period);
  const curSchoolYear = schoolYearKey(curYear);
  const prevYear = curYear - 1;
  const prevSchoolYear = schoolYearKey(prevYear);
  const prevYearSpring = `${curYear}-05`;
  return {
    version: 1,
    students: [
      {
        id: "alex",
        name: "Alex Rivera",
        title: "Student Manufacturing Engineer",
        division: "Additive Manufacturing",
        mentor: "Jordan Ellis",
        reporteeType: "Primary",
        competenceBaseline: [3, 4, 2, 3, 3, 4, 3],
        quads: {
          ...buildPastQuads(
            period,
            3,
            "Lightweight tooling for additive manufacturing",
            "Jordan Ellis",
            "Waiting on scheduled CMM inspection time for lattice coupon batch.",
          ),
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
            progress: 65,
            academicYear: academicYear(period),
            notes: "Three of five builds complete; measurements logged.",
            milestones:
              "Baseline print geometry\nRun 3 infill prototypes\nValidate final tolerance < 0.2 mm",
            reviews: [
              {
                reviewer: "Jordan Ellis",
                role: "Manager",
                at: `${prev1}-10T14:00:00.000Z`,
                status: "Approved",
                comment: "Solid SMART criteria and measurable tolerance target.",
              },
            ],
            progressNotes: [
              {
                id: "alex-note-1",
                at: `${prev1}-18T15:30:00.000Z`,
                text: "Completed prototype builds 1 and 2; reduced support mass by 9%.",
                photos: [],
              },
              {
                id: "alex-note-2",
                at: `${period}-05T11:15:00.000Z`,
                text: "Build 3 passed laser scan check within 0.16 mm tolerance.",
                photos: [],
              },
            ],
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
            academicYear: academicYear(period),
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
        division: "MELD",
        mentor: "Jordan Ellis",
        reporteeType: "Primary",
        competenceBaseline: [3, 4, 3, 3, 4, 3, 4],
        quads: {
          ...buildPastQuads(
            period,
            2,
            "MELD inspection workflow improvement",
            "Jordan Ellis",
            "Need calibrated optical gauge access in Bay 2.",
          ),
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
            submittedAt: `${period}-14T16:20:00.000Z`,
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
            academicYear: academicYear(period),
            notes: "All 20 records reviewed with Jordan.",
            reviews: [
              {
                reviewer: "Jordan Ellis",
                role: "Manager",
                at: `${prev1}-12T10:00:00.000Z`,
                status: "Approved",
                comment: "Approved baseline.",
              },
            ],
          },
        ],
        evaluationDrafts: {},
        selfAssessments: {},
        evaluations: [],
      },
      {
        id: "maya",
        name: "Maya Lin",
        title: "Cybersecurity Engineering Intern",
        division: "Cybersecurity",
        mentor: "Jordan Ellis",
        reporteeType: "Secondary",
        competenceBaseline: [4, 4, 3, 4, 4, 4, 3],
        quads: {
          ...buildPastQuads(
            period,
            3,
            "OT network segmentation audit",
            "Jordan Ellis",
            "Need lab VLAN credentials for PLC gateway testbed.",
          ),
          [period]: {
            project: "OT network segmentation audit",
            objectives:
              "Validate firewall rules isolating CNC controllers from campus network.",
            accomplishments:
              "Mapped 18 endpoints and eliminated 3 unencrypted telemetry ports.",
            nextSteps:
              "Run penetration test checklist and present findings to IT security.",
            challenges:
              "Waiting on IT admin approval for scheduled maintenance window on Cell B switch.",
            status: "Submitted",
            submittedAt: `${period}-12T14:10:00.000Z`,
            feedback: "",
            updatedAt: `${period}-12T14:10:00.000Z`,
          },
        },
        goals: [
          {
            id: "maya-goal-1",
            title: "Harden manufacturing cell telemetry",
            measure:
              "Zero high-severity findings across all 4 CNC workcells.",
            attainable: "Partner with facility IT during Friday maintenance.",
            relevant: "Protects CUI and equipment uptime.",
            due: `${period}-27`,
            progress: 80,
            academicYear: academicYear(period),
            notes: "3 of 4 workcells verified.",
            reviews: [
              {
                reviewer: "Jordan Ellis",
                role: "Manager",
                at: `${prev1}-08T09:30:00.000Z`,
                status: "Approved",
                comment: "Clear scope and realistic schedule.",
              },
            ],
          },
        ],
        evaluationDrafts: {},
        selfAssessments: {
          [curSchoolYear]: {
            ratings: [4, 4, 3, 3, 4, 4, 3],
            submittedAt: `${period}-15T10:00:00.000Z`,
            schoolYear: curSchoolYear,
            comments:
              "Led the OT network segmentation mapping and documented SOPs for incoming students.",
          },
        },
        evaluations: [
          {
            id: "maya-eval-1",
            period: prevYearSpring,
            academicYear: prevYear,
            schoolYear: prevSchoolYear,
            publishedAt: `${prevYearSpring}-20T16:00:00.000Z`,
            reviewer: "Jordan Ellis",
            ratings: [4, 4, 3, 4, 4, 4, 3],
            strengths:
              "Thorough security audit documentation and proactive cross-team coordination.",
            improvement:
              "Delegate routine log reviews to junior team members.",
            nextSteps:
              "Lead the quarterly cybersecurity readiness briefing for M4 and MELD.",
            accomplishments:
              "Completed OT network mapping across 18 manufacturing endpoints.",
            goals: [
              { title: "Harden manufacturing cell telemetry", progress: 80 },
            ],
            selfAssessment: {
              ratings: [3, 4, 3, 3, 4, 4, 3],
              submittedAt: `${prevYearSpring}-15T12:00:00.000Z`,
              comments: "Focused on clear runbooks and test repeatability.",
            },
            outlookMeeting: {
              scheduledAt: `${prevYearSpring}-18T14:00:00.000Z`,
              timeSlot: "Thu 2:00 PM – 2:30 PM EST",
              locationOrLink: "https://teams.microsoft.com/l/meetup-join/cdme-maya",
              organizer: "Jordan Ellis",
              status: "Completed",
            },
            calibration: {
              calibratedAt: `${prevYearSpring}-20T16:00:00.000Z`,
              managerSigned: true,
              managerSignedAt: `${prevYearSpring}-20T16:00:00.000Z`,
              studentSigned: true,
              studentSignedAt: `${prevYearSpring}-21T09:15:00.000Z`,
              continueNextSemester: true,
              continuationNotes: "Recommended for Fall continuation & lead role.",
            },
          },
        ],
      },
      {
        id: "devon",
        name: "Devon Brooks",
        title: "M4 Systems Associate",
        division: "M4",
        mentor: "Marcus Webb",
        reporteeType: "Primary",
        competenceBaseline: [3, 3, 2, 3, 3, 3, 3],
        quads: {
          ...buildPastQuads(
            period,
            2,
            "M4 automated material handling cell",
            "Marcus Webb",
            "Need replacement pneumatic gripper seal kit from stockroom.",
          ),
          [period]: {
            project: "M4 automated material handling cell",
            objectives:
              "Reduce pick-and-place cycle time by 10% on the M4 assembly line.",
            accomplishments:
              "Rewrote PLC path transitions and verified 500 continuous test cycles.",
            nextSteps:
              "Finalize operator safety interlock checklist with M4 lead.",
            challenges:
              "Waiting on safety light curtain bracket delivery from machine shop.",
            status: "Reviewed",
            submittedAt: `${period}-10T11:00:00.000Z`,
            feedback:
              "Great cycle-time reduction. Escalating machine shop bracket priority today.",
            updatedAt: `${period}-11T15:00:00.000Z`,
            reviews: [
              {
                reviewer: "Marcus Webb",
                role: "Manager",
                at: `${period}-11T15:00:00.000Z`,
                status: "Approved",
                comment: "Solid validation cycle count.",
              },
            ],
            comments: [
              {
                reviewer: "Marcus Webb (Manager)",
                at: `${period}-11T15:00:00.000Z`,
                text: "500 continuous cycles is strong evidence. Let's track the light curtain bracket ETA.",
              },
            ],
          },
        },
        goals: [
          {
            id: "devon-goal-1",
            title: "Commission M4 safety interlocks",
            measure: "Pass 100% of EHS commissioning checklist items.",
            attainable: "Schedule joint walkthrough with CDME safety officer.",
            relevant: "Required before production demo.",
            due: `${period}-28`,
            progress: 55,
            academicYear: academicYear(period),
            notes: "Wiring complete; awaiting bracket.",
          },
        ],
        evaluationDrafts: {},
        selfAssessments: {},
        evaluations: [
          {
            id: "devon-eval-1",
            period: prev1,
            academicYear: curYear,
            schoolYear: curSchoolYear,
            publishedAt: `${prev1}-28T15:30:00.000Z`,
            reviewer: "Marcus Webb",
            ratings: [3, 4, 2, 3, 3, 3, 3],
            strengths: "Strong PLC troubleshooting and consistent lab safety.",
            improvement: "Share weekly status summaries earlier in the week.",
            nextSteps: "Complete M4 safety interlock commissioning.",
            accomplishments: "Verified 500 continuous pick-and-place test cycles.",
            goals: [{ title: "Commission M4 safety interlocks", progress: 55 }],
            selfAssessment: {
              ratings: [3, 3, 2, 3, 3, 3, 3],
              submittedAt: `${prev1}-25T10:00:00.000Z`,
            },
            outlookMeeting: {
              scheduledAt: `${prev1}-27T11:00:00.000Z`,
              timeSlot: "Wed 11:00 AM – 11:30 AM EST",
              locationOrLink: "CDME Room 204 / Teams",
              organizer: "Marcus Webb",
              status: "Completed",
            },
            calibration: {
              calibratedAt: `${prev1}-28T15:30:00.000Z`,
              managerSigned: true,
              managerSignedAt: `${prev1}-28T15:30:00.000Z`,
              studentSigned: true,
              studentSignedAt: `${prev1}-28T17:00:00.000Z`,
              continueNextSemester: true,
              continuationNotes: "Continuing in M4 cell integration.",
            },
          },
        ],
      },
      {
        id: "elena",
        name: "Elena Torres",
        title: "Additive Materials Researcher",
        division: "Additive Manufacturing",
        mentor: "Marcus Webb",
        reporteeType: "Secondary",
        competenceBaseline: [3, 4, 3, 3, 4, 4, 3],
        quads: {
          ...buildPastQuads(
            period,
            2,
            "Ti-6Al-4V powder reuse study",
            "Marcus Webb",
            "Need argon purge sensor calibration before next build.",
          ),
          [period]: {
            project: "Ti-6Al-4V powder reuse study",
            objectives:
              "Characterize particle size distribution after 5 reuse cycles.",
            accomplishments:
              "Completed sieve analysis and tensile bar builds for cycle 4.",
            nextSteps: "Run tensile tests on Instron frame.",
            challenges:
              "Instron 100kN load cell fixture is currently booked; need priority lab scheduling.",
            status: "Submitted",
            submittedAt: `${period}-13T17:45:00.000Z`,
            feedback: "",
            updatedAt: `${period}-13T17:45:00.000Z`,
          },
        },
        goals: [
          {
            id: "elena-goal-1",
            title: "Publish powder reuse characterization dataset",
            measure: "Complete 5 reuse cycles and 30 tensile coupons.",
            attainable: "Use EOS M290 and Instron test frame.",
            relevant: "Feeds directly into industry sponsor deliverable.",
            due: `${period}-28`,
            progress: 75,
            academicYear: academicYear(period),
            notes: "Cycle 4 complete.",
            reviews: [
              {
                reviewer: "Marcus Webb",
                role: "Manager",
                at: `${prev1}-14T11:00:00.000Z`,
                status: "Approved",
                comment: "On track for sponsor review.",
              },
            ],
          },
        ],
        evaluationDrafts: {},
        selfAssessments: {
          [curSchoolYear]: {
            ratings: [3, 4, null, null, null, null, null],
            submittedAt: null,
            schoolYear: curSchoolYear,
            comments: "Started drafting self-evaluation notes.",
          },
        },
        evaluations: [],
      },
    ],
  };
}
