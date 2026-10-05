import { z } from "zod";
import { LEARNED_REQUIRED, MAX_ANSWER_LENGTH } from "./config";
import { currentMonth } from "./months";
export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a valid month.")
  .refine(
    (m) => m >= "2000-01" && m <= currentMonth(),
    "Choose the current month or an earlier month (from 2000 onward).",
  );
const answer = z
  .string()
  .max(MAX_ANSWER_LENGTH, "Each answer must be at most 10,000 characters.");
export const draftSchema = z.object({
  month: monthSchema,
  workedOn: answer,
  needHelpWith: answer,
  planningNext: answer,
  learned: answer,
});
export const submitSchema = draftSchema.superRefine((data, ctx) => {
  for (const key of [
    "workedOn",
    "needHelpWith",
    "planningNext",
    ...(LEARNED_REQUIRED ? ["learned"] : []),
  ] as const)
    if (!data[key as keyof typeof data].trim())
      ctx.addIssue({
        code: "custom",
        path: [key],
        message: "Complete all required answers before submitting.",
      });
});
export type Answers = Pick<
  z.infer<typeof draftSchema>,
  "workedOn" | "needHelpWith" | "planningNext" | "learned"
>;
export const fields: {
  key: keyof Answers;
  label: string;
  placeholder: string;
}[] = [
  {
    key: "workedOn",
    label: "WHAT YOU WORKED ON THIS MONTH",
    placeholder: "Projects, milestones, and contributions…",
  },
  {
    key: "needHelpWith",
    label: "WHAT YOU NEED HELP WITH",
    placeholder: "Questions, roadblocks, or support you need…",
  },
  {
    key: "planningNext",
    label: "WHAT ARE YOU PLANNING FOR NEXT MONTH",
    placeholder: "Priorities, next steps, and goals…",
  },
  {
    key: "learned",
    label: "*WHAT YOU LEARNED THIS MONTH*",
    placeholder: "New skills, insights, and lessons to carry forward…",
  },
];
