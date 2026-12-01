import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { workspace, research } from "@/modules/development/service";
import { HistoricalData, ResearchTable } from "@/components/demo/history";
import { academicYear, yearLabel, yearOptions } from "@/lib/academic-year";
import "@/components/demo/prism.css";
export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; feature?: string }>;
}) {
  const actor = await requireUser();
  if (actor.role === "RESEARCHER") {
    const query = await searchParams;
    const result = await research(actor, {
      year: query.year ?? academicYear(),
      feature: query.feature ?? "quads",
    });
    return (
      <div className="prism-connected">
        <div className="prism-review-card-head">
          <h1>Historical Data · Research</h1>
          <Link className="button secondary small-button" href="/dashboard">
            Analytics dashboard
          </Link>
        </div>
        <form className="prism-context">
          <label>
            Academic year
            <select name="year" defaultValue={result.year}>
              {yearOptions(
                Array.from(
                  { length: academicYear() - 1999 },
                  (_, i) => academicYear() - i,
                ),
              ).map((y) => (
                <option key={y} value={y}>
                  {yearLabel(y)}
                </option>
              ))}
              <option value={0}>Academic year unassigned</option>
            </select>
          </label>
          <label>
            Feature
            <select name="feature" defaultValue={result.feature}>
              <option value="quads">Quad Charts</option>
              <option value="goals">Goal Setting</option>
              <option value="evaluations">Performance Evaluation</option>
            </select>
          </label>
          <button className="button">Preview data</button>
        </form>
        <ResearchTable
          rows={result.rows}
          feature={result.feature}
          download={`/api/research/export?year=${result.year}&feature=${result.feature}`}
        />
      </div>
    );
  }
  const data = await workspace(actor);
  return (
    <div className="prism-connected">
      <HistoricalData
        students={data.students}
        selectedStudent={actor.role === "STUDENT" ? actor.id : undefined}
        directBase="/historical-data"
      />
    </div>
  );
}
