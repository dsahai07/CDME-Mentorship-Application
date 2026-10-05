export type Answers = {
  workedOn: string;
  needHelpWith: string;
  planningNext: string;
  learned: string;
};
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
