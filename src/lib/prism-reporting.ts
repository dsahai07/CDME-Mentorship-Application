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

function quadReviewState(q: Student["quads"][string] | undefined) {
  if (!q || q.status === "Draft") return q ? "draft" : "missing";
  const latest = q.reviews?.at(-1);
  if (q.status === "Reviewed" || latest?.status === "Approved") return "reviewed";
  if (latest?.status === "Follow-up") return "followUp";
  return "pendingReview";
}

function avgRating(ratings: number[]) {
  if (!ratings.length) return null;
  return Number(
    (ratings.reduce((sum, n) => sum + n, 0) / ratings.length).toFixed(1),
  );
}

export function detailedMetrics(
  students: Student[],
  year: number,
  expected: Record<string, string[]>,
) {
  const base = groupMetrics(students, year, expected);
  let reviewed = 0,
    followUp = 0,
    pendingReview = 0,
    drafts = 0,
    totalComments = 0;
  for (const s of students) {
    for (const month of expected[s.id] ?? []) {
      if (!inYear(month, year)) continue;
      const q = s.quads[month];
      const state = quadReviewState(q);
      if (state === "reviewed") reviewed++;
      else if (state === "followUp") followUp++;
      else if (state === "pendingReview") pendingReview++;
      else if (state === "draft") drafts++;
    }
    for (const [month, q] of Object.entries(s.quads)) {
      if (!inYear(month, year)) continue;
      totalComments += q.comments?.length ?? 0;
      if (!q.comments?.length && q.feedback.trim()) totalComments++;
    }
  }
  const missing = Math.max(0, base.expected - base.submitted - drafts);
  const goals = students
    .flatMap((s) => s.goals)
    .filter((g) => g.academicYear === year);
  const approvedGoals = goals.filter((g) =>
    g.reviews?.some((r) => r.status === "Approved"),
  ).length;
  const progressNotes = goals.reduce(
    (sum, g) => sum + (g.progressNotes?.length ?? 0),
    0,
  );
  const evals = students
    .flatMap((s) => s.evaluations)
    .filter((e) => (e.academicYear ?? academicYear(e.period)) === year);
  const evalCoverage = students.filter((s) =>
    s.evaluations.some(
      (e) => (e.academicYear ?? academicYear(e.period)) === year,
    ),
  ).length;
  const managerScores = evals.flatMap((e) => e.ratings);
  const studentScores = evals.flatMap((e) => e.selfAssessment?.ratings ?? []);
  return {
    ...base,
    students: students.length,
    reviewed,
    followUp,
    pendingReview,
    drafts,
    missing,
    reviewRate: base.submitted
      ? Math.round((reviewed / base.submitted) * 100)
      : 0,
    approvedGoals,
    goalCompletionRate: base.goals
      ? Math.round((base.completedGoals / base.goals) * 100)
      : 0,
    progressNotes,
    totalComments,
    evalCoverage,
    avgManagerRating: avgRating(managerScores),
    avgStudentRating: avgRating(studentScores),
  };
}

export function monthlyBreakdown(
  students: Student[],
  year: number,
  expected: Record<string, string[]>,
) {
  const months = [
    ...new Set(
      students.flatMap((s) =>
        (expected[s.id] ?? []).filter((m) => inYear(m, year)),
      ),
    ),
  ].sort();
  return months.map((month) => {
    let total = 0,
      reviewed = 0,
      pendingReview = 0,
      followUp = 0,
      draft = 0,
      missing = 0;
    for (const s of students) {
      if (!(expected[s.id] ?? []).includes(month)) continue;
      total++;
      const state = quadReviewState(s.quads[month]);
      if (state === "reviewed") reviewed++;
      else if (state === "pendingReview") pendingReview++;
      else if (state === "followUp") followUp++;
      else if (state === "draft") draft++;
      else missing++;
    }
    const submitted = reviewed + pendingReview + followUp;
    const shortLabel = new Date(`${month}-15T12:00:00`).toLocaleDateString(
      "en-US",
      { month: "short" },
    );
    return {
      month,
      label: shortLabel,
      expected: total,
      reviewed,
      pendingReview,
      followUp,
      draft,
      missing,
      submitted,
      percent: total ? Math.round((submitted / total) * 100) : 0,
    };
  });
}

export function teamComparison(
  allStudents: Student[],
  year: number,
  expected: Record<string, string[]>,
  managerFilter = "",
) {
  const teams = [
    ...new Set(
      allStudents.flatMap((s) => {
        const parts = s.division
          .split(" · ")
          .map((d) => d.trim())
          .filter(Boolean);
        return parts.length ? parts : ["Unassigned"];
      }),
    ),
  ];
  return teams
    .map((team) => {
      const members = allStudents.filter((s) => {
        const divisions = s.division
          .split(" · ")
          .map((d) => d.trim())
          .filter(Boolean);
        const matchesTeam =
          team === "Unassigned"
            ? divisions.length === 0
            : divisions.includes(team);
        const matchesManager =
          !managerFilter || s.mentor.split(" · ").includes(managerFilter);
        return matchesTeam && matchesManager;
      });
      const m = detailedMetrics(members, year, expected);
      return {
        team,
        studentCount: members.length,
        ...m,
      };
    })
    .filter((t) => t.studentCount > 0)
    .sort((a, b) => b.percent - a.percent || b.studentCount - a.studentCount);
}

export function managerComparison(
  students: Student[],
  year: number,
  expected: Record<string, string[]>,
) {
  const managers = [
    ...new Set(
      students.flatMap((s) => {
        const parts = s.mentor
          .split(" · ")
          .map((m) => m.trim())
          .filter(Boolean);
        return parts.length ? parts : ["Unassigned"];
      }),
    ),
  ];
  return managers
    .map((manager) => {
      const members = students.filter((s) => {
        const mentors = s.mentor
          .split(" · ")
          .map((m) => m.trim())
          .filter(Boolean);
        return manager === "Unassigned"
          ? mentors.length === 0
          : mentors.includes(manager);
      });
      const m = detailedMetrics(members, year, expected);
      return {
        manager,
        studentCount: members.length,
        ...m,
      };
    })
    .filter((m) => m.studentCount > 0)
    .sort(
      (a, b) =>
        b.pendingReview - a.pendingReview || b.studentCount - a.studentCount,
    );
}
