import { describe, it, expect } from "vitest";
import { academicYear, yearLabel } from "../src/lib/academic-year";
import {
  expectedMonths,
  groupMetrics,
  researchRows,
  researchCsv,
  researchFields,
} from "../src/lib/prism-reporting";
import { createDemoData, demoSchema } from "../src/components/demo/data";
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
});
