import { coreCompetencies, type Student } from "@/components/demo/data";
import { academicYear, inYear, yearLabel, yearOptions } from "./academic-year";

export const MIN_REPORTABLE_COHORT = 3;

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

export type IdealsCategorySummary = {
  category: string;
  count: number;
  avgManagerScore: number | null;
  avgStudentScore: number | null;
  novice: number;
  developing: number;
  proficient: number;
  master: number;
};

export type IdealsYearTrend = {
  year: number;
  label: string;
  evaluationCount: number;
  suppressed: boolean;
  overallAvg: number | null;
  categories: { category: string; avgScore: number | null }[];
};

export type ResearchMonthlyItem = {
  month: string;
  label: string;
  expected: number;
  submitted: number;
  percent: number;
  reviewed: number;
  pendingReview: number;
  followUp: number;
  draft: number;
  missing: number;
  suppressed: boolean;
};

export type ResearchTeamItem = {
  team: string;
  reportable: boolean;
  studentCount: number | null;
  submitted: number | null;
  expected: number | null;
  percent: number | null;
  reviewRate: number | null;
  progress: number | null;
  evaluations: number | null;
};

export type ResearchAnalyticsData = {
  year: number;
  yearLabel: string;
  availableYears: number[];
  selectedTeam: string;
  availableTeams: string[];
  minCohortSize: number;
  suppressed: boolean;
  suppressionReason: string | null;
  studentCount: number | null;
  summary: {
    submitted: number;
    expected: number;
    percent: number;
    reviewed: number;
    pendingReview: number;
    followUp: number;
    drafts: number;
    missing: number;
    reviewRate: number;
    goals: number;
    completedGoals: number;
    goalCompletionRate: number;
    progress: number;
    approvedGoals: number;
    progressNotes: number;
    evaluations: number;
    evalCoverage: number;
    evalSuppressed: boolean;
    avgManagerRating: number | null;
    avgStudentRating: number | null;
  } | null;
  monthly: ResearchMonthlyItem[];
  teams: ResearchTeamItem[];
  idealsCategories: IdealsCategorySummary[];
  idealsYearlyTrend: IdealsYearTrend[];
};

function canReportCohort(
  groupSize: number,
  totalSize: number,
  isFiltered: boolean,
): boolean {
  if (groupSize === 0) return true;
  if (groupSize < MIN_REPORTABLE_COHORT) return false;
  if (
    isFiltered &&
    totalSize - groupSize > 0 &&
    totalSize - groupSize < MIN_REPORTABLE_COHORT
  ) {
    return false;
  }
  return true;
}

export function buildResearchAnalytics(
  students: Student[],
  year: number,
  expected: Record<string, string[]>,
  selectedTeam = "",
): ResearchAnalyticsData {
  const availableYears = yearOptions(
    students.flatMap((s) => [
      ...Object.keys(s.quads).map(academicYear),
      ...s.goals.map((g) => g.academicYear),
      ...s.evaluations.map((e) => e.academicYear ?? academicYear(e.period)),
    ]),
  );
  const availableTeams = [
    ...new Set(
      students.flatMap((s) =>
        s.division
          .split(" · ")
          .map((d) => d.trim())
          .filter(Boolean),
      ),
    ),
  ].sort();

  const teamFilter = availableTeams.includes(selectedTeam) ? selectedTeam : "";
  const group = teamFilter
    ? students.filter((s) =>
        s.division
          .split(" · ")
          .map((d) => d.trim())
          .includes(teamFilter),
      )
    : students;

  const isSmallOrComplementary =
    group.length > 0 &&
    !canReportCohort(group.length, students.length, Boolean(teamFilter));

  const teamBenchmarksRaw = teamComparison(students, year, expected);
  const teams: ResearchTeamItem[] = teamBenchmarksRaw.map((t) => {
    const reportable = canReportCohort(t.studentCount, students.length, true);
    if (!reportable) {
      return {
        team: t.team,
        reportable: false,
        studentCount: null,
        submitted: null,
        expected: null,
        percent: null,
        reviewRate: null,
        progress: null,
        evaluations: null,
      };
    }
    return {
      team: t.team,
      reportable: true,
      studentCount: t.studentCount,
      submitted: t.submitted,
      expected: t.expected,
      percent: t.percent,
      reviewRate: t.reviewRate,
      progress: t.progress,
      evaluations: t.evaluations,
    };
  });

  if (isSmallOrComplementary) {
    return {
      year,
      yearLabel: yearLabel(year),
      availableYears,
      selectedTeam: teamFilter,
      availableTeams,
      minCohortSize: MIN_REPORTABLE_COHORT,
      suppressed: true,
      suppressionReason: `Results are suppressed when a selection has fewer than ${MIN_REPORTABLE_COHORT} students (or isolates a smaller group) to prevent identifying individual records.`,
      studentCount: null,
      summary: null,
      monthly: [],
      teams,
      idealsCategories: [],
      idealsYearlyTrend: [],
    };
  }

  const m = detailedMetrics(group, year, expected);
  const evalSuppressed =
    m.evalCoverage > 0 && m.evalCoverage < MIN_REPORTABLE_COHORT;

  const monthly: ResearchMonthlyItem[] = monthlyBreakdown(
    group,
    year,
    expected,
  ).map((item) => {
    if (item.expected > 0 && item.expected < MIN_REPORTABLE_COHORT) {
      return {
        month: item.month,
        label: item.label,
        expected: 0,
        submitted: 0,
        percent: 0,
        reviewed: 0,
        pendingReview: 0,
        followUp: 0,
        draft: 0,
        missing: 0,
        suppressed: true,
      };
    }
    return { ...item, suppressed: false };
  });

  const completedYearEvals = group.flatMap((s) =>
    s.evaluations.filter(
      (e) => (e.academicYear ?? academicYear(e.period)) === year,
    ),
  );

  const idealsCategories: IdealsCategorySummary[] = coreCompetencies.map(
    (comp, idx) => {
      if (evalSuppressed) {
        return {
          category: comp.name,
          count: 0,
          avgManagerScore: null,
          avgStudentScore: null,
          novice: 0,
          developing: 0,
          proficient: 0,
          master: 0,
        };
      }
      const managerScores: number[] = [];
      const studentScores: number[] = [];
      const counts = { novice: 0, developing: 0, proficient: 0, master: 0 };
      for (const e of completedYearEvals) {
        const mgr = e.ratings[idx];
        if (typeof mgr === "number") {
          managerScores.push(mgr);
          if (mgr <= 1) counts.novice++;
          else if (mgr === 2) counts.developing++;
          else if (mgr === 3) counts.proficient++;
          else counts.master++;
        }
        const stu = e.selfAssessment?.ratings[idx];
        if (typeof stu === "number") studentScores.push(stu);
      }
      const count = managerScores.length;
      const cellSuppressed = count > 0 && count < MIN_REPORTABLE_COHORT;
      return {
        category: comp.name,
        count: cellSuppressed ? 0 : count,
        avgManagerScore: cellSuppressed ? null : avgRating(managerScores),
        avgStudentScore:
          studentScores.length < MIN_REPORTABLE_COHORT
            ? null
            : avgRating(studentScores),
        novice: cellSuppressed ? 0 : counts.novice,
        developing: cellSuppressed ? 0 : counts.developing,
        proficient: cellSuppressed ? 0 : counts.proficient,
        master: cellSuppressed ? 0 : counts.master,
      };
    },
  );

  const idealsYearlyTrend: IdealsYearTrend[] = [...availableYears]
    .sort((a, b) => a - b)
    .map((yr) => {
      const yrEvals = group.flatMap((s) =>
        s.evaluations.filter(
          (e) => (e.academicYear ?? academicYear(e.period)) === yr,
        ),
      );
      const yrStudents = group.filter((s) =>
        s.evaluations.some(
          (e) => (e.academicYear ?? academicYear(e.period)) === yr,
        ),
      ).length;
      if (yrStudents > 0 && yrStudents < MIN_REPORTABLE_COHORT) {
        return {
          year: yr,
          label: yearLabel(yr),
          evaluationCount: 0,
          suppressed: true,
          overallAvg: null,
          categories: [],
        };
      }
      const allScores = yrEvals.flatMap((e) => e.ratings);
      return {
        year: yr,
        label: yearLabel(yr),
        evaluationCount: yrEvals.length,
        suppressed: false,
        overallAvg: avgRating(allScores),
        categories: coreCompetencies.map((comp, idx) => {
          const scores = yrEvals
            .map((e) => e.ratings[idx])
            .filter((n): n is number => typeof n === "number");
          return {
            category: comp.name,
            avgScore:
              scores.length >= MIN_REPORTABLE_COHORT ? avgRating(scores) : null,
          };
        }),
      };
    })
    .filter((t) => t.evaluationCount > 0 || t.suppressed);

  return {
    year,
    yearLabel: yearLabel(year),
    availableYears,
    selectedTeam: teamFilter,
    availableTeams,
    minCohortSize: MIN_REPORTABLE_COHORT,
    suppressed: false,
    suppressionReason: null,
    studentCount: group.length,
    summary: {
      submitted: m.submitted,
      expected: m.expected,
      percent: m.percent,
      reviewed: m.reviewed,
      pendingReview: m.pendingReview,
      followUp: m.followUp,
      drafts: m.drafts,
      missing: m.missing,
      reviewRate: m.reviewRate,
      goals: m.goals,
      completedGoals: m.completedGoals,
      goalCompletionRate: m.goalCompletionRate,
      progress: m.progress,
      approvedGoals: m.approvedGoals,
      progressNotes: m.progressNotes,
      evaluations: m.evaluations,
      evalCoverage: evalSuppressed ? 0 : m.evalCoverage,
      evalSuppressed,
      avgManagerRating: evalSuppressed ? null : m.avgManagerRating,
      avgStudentRating: evalSuppressed ? null : m.avgStudentRating,
    },
    monthly,
    teams,
    idealsCategories,
    idealsYearlyTrend,
  };
}
