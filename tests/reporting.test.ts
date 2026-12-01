import { describe, it, expect } from "vitest";
import {
  academicYear,
  parseSchoolYear,
  schoolYearKey,
  yearLabel,
} from "../src/lib/academic-year";
import {
  expectedMonths,
  groupMetrics,
  detailedMetrics,
  monthlyBreakdown,
  teamComparison,
  managerComparison,
  researchRows,
  researchCsv,
  researchFields,
  buildResearchAnalytics,
  MIN_REPORTABLE_COHORT,
} from "../src/lib/prism-reporting";
import {
  createDemoData,
  demoSchema,
  getYearEvaluationState,
} from "../src/components/demo/data";
describe("academic history and research projections", () => {
  it("uses August school-year boundaries and preserves unassigned legacy goals", () => {
    expect(academicYear("2026-07")).toBe(2025);
    expect(academicYear("2026-08")).toBe(2026);
    expect(yearLabel(2026)).toBe("2026–2027");
    expect(yearLabel(undefined)).toBe("Academic year unassigned");
    const data = createDemoData();
    delete data.students[0].goals[0].academicYear;
    const restored = demoSchema.parse(data);
    expect(restored.students[0].goals[0].academicYear).toBeUndefined();
    expect(restored.students[0].goals[0].notes).toBe(
      data.students[0].goals[0].notes,
    );
  });
  it("counts missing expected charts in the denominator and filters every metric by year", () => {
    const s = createDemoData().students[0];
    const q = Object.values(s.quads)[0];
    s.quads = {
      "2026-08": { ...q, status: "Submitted" },
      "2026-09": { ...q, status: "Draft" },
      "2025-08": { ...q, status: "Submitted" },
    };
    s.goals[0].academicYear = 2026;
    s.goals[0].progress = 100;
    s.goals[1].academicYear = 2025;
    const m = groupMetrics([s], 2026, {
      [s.id]: expectedMonths(2026, "2026-11"),
    });
    expect(m).toMatchObject({
      submitted: 1,
      expected: 4,
      percent: 25,
      goals: 1,
      completedGoals: 1,
      progress: 100,
      evaluations: 0,
    });
    expect(groupMetrics([], 2026, {})).toMatchObject({
      expected: 0,
      percent: 0,
    });
  });
  it("exports exactly the preview allowlist, including for empty result sets", () => {
    const students = createDemoData().students;
    const year = academicYear();
    for (const s of students)
      for (const g of s.goals) {
        g.title = "=private@email.osu.edu";
        g.notes = "PRIVATE COMMENT";
        g.progressNotes = [
          {
            id: "secret-id",
            at: new Date().toISOString(),
            text: "IDENTIFYING FREE TEXT",
            photos: [
              {
                id: "photo",
                name: "Alex.png",
                data: "data:image/png;base64,AAAA",
              },
            ],
          },
        ];
      }
    for (const feature of ["quads", "goals", "evaluations"] as const) {
      const rows = researchRows(students, year, feature);
      const csv = researchCsv(rows, feature);
      for (const row of rows)
        expect(Object.keys(row)).toEqual(researchFields[feature]);
      expect(csv.split("\r\n")).toHaveLength(rows.length + 1);
      expect(JSON.stringify(rows) + csv).not.toMatch(
        /Alex|Rivera|osu.edu|PRIVATE|IDENTIFYING|data:image|secret-id/,
      );
      expect(researchCsv([], feature).split("\r\n")).toHaveLength(1);
    }
  });
  it("computes team comparisons, monthly breakdown, and detailed metrics", () => {
    const students = createDemoData().students.slice(0, 2);
    const year = academicYear();
    const m0 = `${year}-08`;
    const m1 = `${year}-09`;
    students[0].division = "MELD";
    students[0].mentor = "Jordan Ellis";
    students[0].quads = {
      [m0]: {
        ...Object.values(students[0].quads)[0],
        status: "Reviewed",
        reviews: [
          {
            reviewer: "Jordan Ellis",
            role: "Manager",
            at: `${m0}-28T12:00:00.000Z`,
            status: "Approved",
            comment: "Great",
          },
        ],
        comments: [
          {
            reviewer: "Jordan Ellis (Manager)",
            at: `${m0}-28T12:00:00.000Z`,
            text: "Nice work",
          },
        ],
      },
      [m1]: {
        ...Object.values(students[0].quads)[0],
        status: "Draft",
        feedback: "",
        reviews: [],
        comments: [],
      },
    };
    students[1].division = "Composites";
    students[1].mentor = "Taylor Chen";
    students[1].quads = {
      [m0]: {
        ...Object.values(students[1].quads)[0],
        status: "Submitted",
        feedback: "",
        reviews: [],
        comments: [],
      },
    };
    const expected = {
      [students[0].id]: [m0, m1],
      [students[1].id]: [m0, m1],
    };
    const detail = detailedMetrics(students, year, expected);
    expect(detail.submitted).toBe(2);
    expect(detail.expected).toBe(4);
    expect(detail.reviewed).toBe(1);
    expect(detail.pendingReview).toBe(1);
    expect(detail.drafts).toBe(1);
    expect(detail.missing).toBe(1);
    expect(detail.reviewRate).toBe(50);
    expect(detail.totalComments).toBe(1);

    const months = monthlyBreakdown(students, year, expected);
    expect(months).toHaveLength(2);
    expect(months[0]).toMatchObject({
      month: m0,
      expected: 2,
      reviewed: 1,
      pendingReview: 1,
      percent: 100,
    });

    const teams = teamComparison(students, year, expected);
    expect(teams.map((t) => t.team).sort()).toEqual(["Composites", "MELD"]);
    const mgrs = managerComparison(students, year, expected);
    expect(mgrs.map((m) => m.manager).sort()).toEqual([
      "Jordan Ellis",
      "Taylor Chen",
    ]);
  });
  it("scopes performance evaluations once per school year across legacy and annual keys", () => {
    expect(schoolYearKey(2026)).toBe("2026-2027");
    expect(parseSchoolYear("2026-2027")).toBe(2026);
    expect(parseSchoolYear("2026-11")).toBe(2026);
    expect(parseSchoolYear("2027-02")).toBe(2026);

    const students = createDemoData().students;
    const curYear = academicYear();
    const alexState = getYearEvaluationState(students[0], curYear);
    expect(alexState.hasStarted).toBe(false);
    expect(alexState.schoolYear).toBe(schoolYearKey(curYear));

    const mayaPrev = getYearEvaluationState(students[2], curYear - 1);
    expect(mayaPrev.publishedEvaluation?.id).toBe("maya-eval-1");
    const mayaCur = getYearEvaluationState(students[2], curYear);
    expect(mayaCur.publishedEvaluation).toBeUndefined();
    expect(mayaCur.selfAssessment?.submittedAt).toBeTruthy();

    const devonCur = getYearEvaluationState(students[3], curYear);
    expect(devonCur.publishedEvaluation?.id).toBe("devon-eval-1");
  });
  it("computes anonymized researcher analytics, IDEALS category trends, and small-group suppression", () => {
    const base = createDemoData().students;
    const year = academicYear();
    const expected = Object.fromEntries(
      base.map((s) => [s.id, expectedMonths(year, `${year}-11`)]),
    );
    // Attach sensitive comments/photos to ensure researcher analytics excludes them
    const firstQuadKey = Object.keys(base[0].quads)[0];
    base[0].quads[firstQuadKey].photos = [
      {
        id: "quad-photo-1",
        name: "SecretSpecimen.png",
        data: "data:image/png;base64,AAAA",
      },
    ];
    base[0].quads[firstQuadKey].challenges = "CONFIDENTIAL_BLOCKER_TEXT";

    const full = buildResearchAnalytics(base, year, expected, "");
    expect(full.suppressed).toBe(false);
    expect(full.studentCount).toBe(5);
    const serialized = JSON.stringify(full);
    expect(serialized).not.toMatch(
      /Alex|Rivera|Jordan|Marcus|SecretSpecimen|CONFIDENTIAL_BLOCKER_TEXT|data:image|alex|devon/,
    );
    // Single-student team (< MIN_REPORTABLE_COHORT) is suppressed
    const smallTeam = buildResearchAnalytics(base, year, expected, "MELD");
    expect(smallTeam.suppressed).toBe(true);
    expect(smallTeam.summary).toBeNull();
    expect(smallTeam.monthly).toEqual([]);

    // Complementary suppression: 4 in Team A leaves 1 in Team B -> both Team A and Team B suppressed
    const five = base.map((s, idx) => ({
      ...s,
      division: idx < 4 ? "TeamAlpha" : "TeamBeta",
    }));
    const alpha = buildResearchAnalytics(five, year, expected, "TeamAlpha");
    expect(alpha.suppressed).toBe(true);
    expect(alpha.summary).toBeNull();

    // Two cohorts each >= MIN_REPORTABLE_COHORT with completed evaluations expose IDEALS trends
    const six = [...base, { ...base[0], id: "extra" }].map((s, idx) => ({
      ...s,
      division: idx < MIN_REPORTABLE_COHORT ? "TeamOne" : "TeamTwo",
      evaluations: [
        {
          id: `eval-${idx}`,
          period: `${year}-11`,
          academicYear: year,
          schoolYear: schoolYearKey(year),
          publishedAt: `${year}-11-20T12:00:00.000Z`,
          reviewer: "Manager Name",
          ratings: [4, 3, 2, 4, 3, 4, 3],
          strengths: "SECRET_STRENGTH",
          improvement: "SECRET_IMPROVEMENT",
          nextSteps: "SECRET_NEXT",
          accomplishments: "SECRET_ACC",
          goals: [],
        },
      ],
    }));
    const teamOne = buildResearchAnalytics(six, year, expected, "TeamOne");
    expect(teamOne.suppressed).toBe(false);
    expect(teamOne.summary?.evalSuppressed).toBe(false);
    expect(teamOne.idealsCategories).toHaveLength(7);
    expect(teamOne.idealsCategories[0]).toMatchObject({
      category: "Communication",
      avgManagerScore: 4,
      master: 3,
    });
    expect(JSON.stringify(teamOne)).not.toMatch(
      /SECRET_|Manager Name|extra/,
    );
  });
});
