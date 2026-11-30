import type { Student } from "@/components/demo/data";
import { academicYear, inYear, yearLabel } from "./academic-year";

const approval = (
  reviews: Student["goals"][number]["reviews"],
  role: "Manager" | "Admin",
) =>
  reviews?.filter((r) => r.role === role).at(-1)?.status ??
  "No review recorded";

export type Feature = "quads" | "goals" | "evaluations";
export type ResearchRow = Record<string, string | number>;
export const researchFields: Record<Feature, string[]> = {
  quads: [
    "Academic year",
    "Month",
    "Completion",
    "Manager approval",
    "Admin approval",
  ],
  goals: [
    "Academic year",
    "Progress percent",
    "Milestone count",
    "Progress note count",
    "Manager approval",
  ],
  evaluations: [
    "Academic year",
    "Student completed",
    ...[1, 2, 3, 4].flatMap((i) => [
      `Student criterion ${i}`,
      `Manager criterion ${i}`,
    ]),
  ],
};
export function researchRows(
  students: Student[],
  year: number,
  feature: Feature,
): ResearchRow[] {
  // An explicit allowlist: never spread a record into research output.
  return students.flatMap((s): ResearchRow[] => {
    if (feature === "quads")
      return Object.entries(s.quads)
        .filter(([month]) => inYear(month, year))
        .map(([month, q]) => ({
          "Academic year": yearLabel(year || null),
          Month: Number(month.slice(5)),
          Completion: q.status === "Draft" ? "Draft" : "Submitted",
          "Manager approval": approval(q.reviews, "Manager"),
          "Admin approval": approval(q.reviews, "Admin"),
        }));
    if (feature === "goals")
      return s.goals
        .filter((g) =>
          year === 0 ? g.academicYear == null : g.academicYear === year,
        )
        .map((g) => ({
          "Academic year": yearLabel(year || null),
          "Progress percent": g.progress,
          "Milestone count":
            g.milestones?.split("\n").filter((x) => x.trim()).length ?? 0,
          "Progress note count": g.progressNotes?.length ?? 0,
          "Manager approval": approval(g.reviews, "Manager"),
        }));
    return s.evaluations
      .filter((e) => (e.academicYear ?? academicYear(e.period)) === year)
      .map((e) => {
        const row: ResearchRow = {
          "Academic year": yearLabel(year || null),
          "Student completed": e.selfAssessment ? "Yes" : "Not recorded",
        };
        for (let i = 0; i < 4; i++) {
          row[`Student criterion ${i + 1}`] =
            e.selfAssessment?.ratings[i] ?? "Not recorded";
          row[`Manager criterion ${i + 1}`] = e.ratings[i];
        }
        return row;
      });
  });
}
export function researchCsv(rows: ResearchRow[], feature: Feature) {
  const quote = (value: string | number) =>
    `"${String(value).replace(/"/g, '""')}"`;
  const fields = researchFields[feature];
  return [fields, ...rows.map((row) => fields.map((f) => row[f] ?? ""))]
    .map((row) => row.map(quote).join(","))
    .join("\r\n");
}
export function expectedMonths(year: number, current: string) {
  return Array.from(
    { length: 12 },
    (_, i) =>
      `${year + (i >= 5 ? 1 : 0)}-${String(((i + 7) % 12) + 1).padStart(2, "0")}`,
  ).filter((m) => m <= current);
}
export function groupMetrics(
  students: Student[],
  year: number,
  expected: Record<string, string[]>,
) {
  let submitted = 0,
    total = 0;
  for (const s of students)
    for (const month of expected[s.id] ?? []) {
      if (!inYear(month, year)) continue;
      total++;
      if (s.quads[month] && s.quads[month].status !== "Draft") submitted++;
    }
  const goals = students
    .flatMap((s) => s.goals)
    .filter((g) => g.academicYear === year);
  const evaluations = students
    .flatMap((s) => s.evaluations)
    .filter((e) => (e.academicYear ?? academicYear(e.period)) === year);
  return {
    submitted,
    expected: total,
    percent: total ? Math.round((submitted / total) * 100) : 0,
    goals: goals.length,
    completedGoals: goals.filter((g) => g.progress === 100).length,
    progress: goals.length
      ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
      : 0,
    evaluations: evaluations.length,
  };
}
