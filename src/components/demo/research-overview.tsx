"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import type { ResearchAnalyticsData } from "@/lib/prism-reporting";
import { DonutGauge, YearSelect } from "./history";

export function ResearchOverview({
  initial,
  mode,
  exportHref,
  onOpenExport,
  onComputeLocal,
}: {
  initial: ResearchAnalyticsData;
  mode: "api" | "local";
  exportHref?: string;
  onOpenExport?: () => void;
  onComputeLocal?: (year: number, team: string) => ResearchAnalyticsData;
}) {
  const [data, setData] = useState<ResearchAnalyticsData>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function applyFilter(nextYear: number, nextTeam: string) {
    setError("");
    if (mode === "local" && onComputeLocal) {
      setData(onComputeLocal(nextYear, nextTeam));
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ year: String(nextYear) });
      if (nextTeam) params.set("team", nextTeam);
      const res = await fetch(`/api/research/analytics?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Unable to load research analytics.");
      }
      const nextData = (await res.json()) as ResearchAnalyticsData;
      setData(nextData);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load research analytics.",
      );
    } finally {
      setLoading(false);
    }
  }

  const summary = data.summary;
  const maxExpected = Math.max(
    1,
    ...data.monthly.map((m) => (m.suppressed ? 0 : m.expected)),
  );

  return (
    <>
      <div className="prism-admin-header">
        <div className="prism-review-card-head">
          <div>
            <span className="eyebrow">ANONYMIZED RESEARCH ANALYTICS</span>
            <h1>Cohort progression &amp; trends</h1>
            <p className="prism-muted-note">
              Read-only aggregate view (
              {data.studentCount !== null
                ? `${data.studentCount} ${data.studentCount === 1 ? "student" : "students"} in scope`
                : "cohort suppressed"}
              ). Excludes all student and manager identities, written responses,
              comments, and uploaded images. Groups with fewer than{" "}
              {data.minCohortSize} students are suppressed.
            </p>
          </div>
          {exportHref ? (
            <Link className="button secondary small-button" href={exportHref}>
              Anonymized CSV export <ArrowRight size={14} />
            </Link>
          ) : onOpenExport ? (
            <button
              type="button"
              className="button secondary small-button"
              onClick={onOpenExport}
            >
              Anonymized CSV export <ArrowRight size={14} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Filters (Year & CDME Team only — no student or manager drill-downs) */}
      <div className="prism-context">
        <label>
          CDME team
          <select
            aria-label="CDME team"
            value={data.selectedTeam}
            disabled={loading}
            onChange={(e) => void applyFilter(data.year, e.target.value)}
          >
            <option value="">All teams</option>
            {data.availableTeams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <YearSelect
          value={data.year}
          onChange={(y) => void applyFilter(y, data.selectedTeam)}
          years={data.availableYears}
        />
        {data.selectedTeam && (
          <button
            type="button"
            className="button secondary small-button"
            disabled={loading}
            onClick={() => void applyFilter(data.year, "")}
          >
            Reset filters
          </button>
        )}
        <span className="prism-pill">
          <ShieldCheck size={13} aria-hidden="true" />
          Aggregate-only · Read-only
        </span>
      </div>

      {error && (
        <p role="alert" className="prism-warning">
          {error}
        </p>
      )}

      {data.suppressed || !summary ? (
        <section
          className="prism-panel"
          role="status"
          aria-label="Cohort privacy suppression notice"
        >
          <span className="eyebrow">PRIVACY PROTECTION ACTIVE</span>
          <h2>Group too small to report</h2>
          <p className="prism-muted-note">
            {data.suppressionReason ??
              `Select a cohort with at least ${data.minCohortSize} students to view aggregate metrics.`}
          </p>
        </section>
      ) : (
        <>
          {/* KPI Row matching Management Admin */}
          <div className="prism-kpi-grid">
            <article className="prism-panel prism-kpi-card">
              <div className="prism-kpi-top">
                <div>
                  <span className="eyebrow">MONTHLY REFLECTIONS</span>
                  <h2>Quad Chart completion</h2>
                  <p className="prism-kpi-main">
                    {summary.submitted} of {summary.expected} expected
                    submissions ({summary.percent}%)
                  </p>
                </div>
                <DonutGauge
                  percent={summary.percent}
                  label={`Quad Chart completion ${summary.percent}%`}
                  tone="#bb0000"
                />
              </div>
              <div className="prism-pill-group">
                <span className="prism-pill green">
                  {summary.reviewed} reviewed
                </span>
                <span className="prism-pill amber">
                  {summary.pendingReview} awaiting review
                </span>
                {summary.followUp > 0 && (
                  <span className="prism-pill amber">
                    {summary.followUp} follow-up
                  </span>
                )}
                <span className="prism-pill">{summary.drafts} draft</span>
              </div>
              {!summary.expected && (
                <small className="prism-muted-note">
                  No submissions expected for this selection.
                </small>
              )}
            </article>

            <article className="prism-panel prism-kpi-card">
              <div className="prism-kpi-top">
                <div>
                  <span className="eyebrow">SMART GOALS</span>
                  <h2>Goal progress</h2>
                  <p className="prism-kpi-main">
                    {summary.completedGoals} of {summary.goals} goals completed
                  </p>
                  <p className="prism-muted-note">
                    {summary.progress}% average progress
                  </p>
                </div>
                <DonutGauge
                  percent={summary.progress}
                  label={`Average goal progress ${summary.progress}%`}
                  tone="#2f7a4d"
                />
              </div>
              <div className="prism-pill-group">
                <span className="prism-pill green">
                  {summary.goalCompletionRate}% completion rate
                </span>
                <span className="prism-pill">
                  {summary.approvedGoals} mentor-approved
                </span>
                <span className="prism-pill">
                  {summary.progressNotes} progress notes
                </span>
              </div>
            </article>

            <article className="prism-panel prism-kpi-card">
              <div className="prism-kpi-top">
                <div>
                  <span className="eyebrow">EVALUATIONS</span>
                  <h2>Completed performance evaluations</h2>
                  <p className="prism-kpi-big">{summary.evaluations}</p>
                </div>
                <div className="prism-rating-box">
                  <small>AVG MANAGER SCORE</small>
                  <strong>
                    {summary.evalSuppressed
                      ? "—"
                      : (summary.avgManagerRating ?? "—")}
                    <span>/5</span>
                  </strong>
                </div>
              </div>
              <div className="prism-pill-group">
                {summary.evalSuppressed ? (
                  <span className="prism-pill amber">
                    Scores suppressed (&lt; {data.minCohortSize} evaluations)
                  </span>
                ) : (
                  <>
                    <span className="prism-pill">
                      {summary.evalCoverage} / {data.studentCount} students
                      evaluated
                    </span>
                    {summary.avgStudentRating !== null && (
                      <span className="prism-pill">
                        Self-rating avg: {summary.avgStudentRating}/5
                      </span>
                    )}
                  </>
                )}
              </div>
            </article>

            <article className="prism-panel prism-kpi-card">
              <div className="prism-kpi-top">
                <div>
                  <span className="eyebrow">MENTORSHIP PULSE</span>
                  <h2>Review &amp; feedback rate</h2>
                  <p className="prism-kpi-big">{summary.reviewRate}%</p>
                </div>
                <DonutGauge
                  percent={summary.reviewRate}
                  label={`Review rate ${summary.reviewRate}%`}
                  tone="#3b6ea5"
                />
              </div>
              <div className="prism-pill-group">
                <span className="prism-pill green">
                  Threshold ≥ {data.minCohortSize} students met
                </span>
                <span className="prism-pill">
                  {data.yearLabel} cohort
                </span>
              </div>
            </article>
          </div>

          {/* Monthly Quad Chart Completion & Team Benchmarks */}
          <div className="prism-charts-grid">
            <section className="prism-panel">
              <div className="prism-review-card-head">
                <div>
                  <span className="eyebrow">COMPLETION TIMELINE</span>
                  <h2>Monthly submission &amp; review results</h2>
                </div>
                <div className="prism-chart-legend">
                  <span>
                    <i style={{ background: "#2f7a4d" }} /> Reviewed
                  </span>
                  <span>
                    <i style={{ background: "#3b6ea5" }} /> Awaiting review
                  </span>
                  <span>
                    <i style={{ background: "#d9822b" }} /> Follow-up
                  </span>
                  <span>
                    <i style={{ background: "#dfe4ea" }} /> Draft / missing
                  </span>
                </div>
              </div>
              {data.monthly.length ? (
                <div
                  className="prism-bar-chart"
                  role="region"
                  aria-label="Monthly completion chart"
                >
                  <div className="prism-bars">
                    {data.monthly.map((m) => {
                      if (m.suppressed) {
                        return (
                          <div
                            className="prism-bar-col"
                            key={m.month}
                            title={`${m.label}: suppressed (fewer than ${data.minCohortSize} expected)`}
                          >
                            <span className="prism-bar-pct">—</span>
                            <div
                              className="prism-bar-stack"
                              style={{ height: 140 }}
                            />
                            <span className="prism-bar-count">&lt; {data.minCohortSize}</span>
                            <span className="prism-bar-label">{m.label}</span>
                          </div>
                        );
                      }
                      const totalH = Math.round(
                        (m.expected / maxExpected) * 140,
                      );
                      const revH = m.expected
                        ? Math.round((m.reviewed / m.expected) * totalH)
                        : 0;
                      const pendH = m.expected
                        ? Math.round((m.pendingReview / m.expected) * totalH)
                        : 0;
                      const folH = m.expected
                        ? Math.round((m.followUp / m.expected) * totalH)
                        : 0;
                      const remH = Math.max(0, totalH - revH - pendH - folH);
                      return (
                        <div
                          className="prism-bar-col"
                          key={m.month}
                          title={`${m.label}: ${m.submitted}/${m.expected} submitted (${m.percent}%), ${m.reviewed} reviewed`}
                        >
                          <span className="prism-bar-pct">{m.percent}%</span>
                          <div
                            className="prism-bar-stack"
                            style={{ height: 140 }}
                          >
                            {remH > 0 && (
                              <div
                                className="prism-bar-seg"
                                style={{ height: remH, background: "#e2e7ec" }}
                              />
                            )}
                            {folH > 0 && (
                              <div
                                className="prism-bar-seg"
                                style={{ height: folH, background: "#d9822b" }}
                              />
                            )}
                            {pendH > 0 && (
                              <div
                                className="prism-bar-seg"
                                style={{ height: pendH, background: "#3b6ea5" }}
                              />
                            )}
                            {revH > 0 && (
                              <div
                                className="prism-bar-seg"
                                style={{ height: revH, background: "#2f7a4d" }}
                              />
                            )}
                          </div>
                          <span className="prism-bar-count">
                            {m.submitted}/{m.expected}
                          </span>
                          <span className="prism-bar-label">{m.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="prism-muted-note">
                  No opened periods recorded for this academic year.
                </p>
              )}
            </section>

            <section className="prism-panel">
              <div className="prism-review-card-head">
                <div>
                  <span className="eyebrow">TEAM BENCHMARKS</span>
                  <h2>Team comparisons</h2>
                </div>
                <span className="prism-muted-note">
                  Groups &lt; {data.minCohortSize} students suppressed
                </span>
              </div>
              {data.teams.length ? (
                <div className="prism-team-bars">
                  {data.teams.map((t) => {
                    const isSelected = data.selectedTeam === t.team;
                    if (!t.reportable) {
                      return (
                        <div
                          key={t.team}
                          className="prism-team-bar-card is-suppressed"
                        >
                          <div className="prism-team-bar-head">
                            <strong>{t.team}</strong>
                            <span className="prism-pill">
                              Suppressed (&lt; {data.minCohortSize} students)
                            </span>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <button
                        type="button"
                        key={t.team}
                        className={`prism-team-bar-card ${isSelected ? "selected" : ""}`}
                        disabled={loading}
                        onClick={() =>
                          void applyFilter(data.year, isSelected ? "" : t.team)
                        }
                      >
                        <div className="prism-team-bar-head">
                          <strong>{t.team}</strong>
                          <span>
                            {t.studentCount} students · {t.evaluations} evals
                          </span>
                        </div>
                        <div className="prism-compare-metrics">
                          <div>
                            <small>
                              Quad Charts: {t.percent}% ({t.submitted}/
                              {t.expected})
                            </small>
                            <div className="prism-track">
                              <div
                                className="prism-fill red"
                                style={{ width: `${t.percent ?? 0}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <small>Reviewed: {t.reviewRate}%</small>
                            <div className="prism-track">
                              <div
                                className="prism-fill blue"
                                style={{ width: `${t.reviewRate ?? 0}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <small>Goal progress: {t.progress}%</small>
                            <div className="prism-track">
                              <div
                                className="prism-fill green"
                                style={{ width: `${t.progress ?? 0}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="prism-muted-note">
                  No team data for this selection.
                </p>
              )}
            </section>
          </div>
        </>
      )}

      {/* IDEALS Category Evaluation Breakdown & Multi-Year Trends */}
      {!data.suppressed && summary && (
        <div className="prism-charts-grid">
          <section className="prism-panel">
            <div className="prism-review-card-head">
              <div>
                <span className="eyebrow">IDEALS COMPETENCY EVALUATION</span>
                <h2>Completed evaluation scores by IDEALS category</h2>
              </div>
              <div className="prism-chart-legend">
                <span>
                  <i style={{ background: "#94a3b8" }} /> Novice
                </span>
                <span>
                  <i style={{ background: "#d9822b" }} /> Developing
                </span>
                <span>
                  <i style={{ background: "#3b6ea5" }} /> Proficient
                </span>
                <span>
                  <i style={{ background: "#2f7a4d" }} /> Master
                </span>
              </div>
            </div>
            {summary.evalSuppressed ? (
              <p className="prism-muted-note">
                IDEALS category scores are suppressed when fewer than{" "}
                {data.minCohortSize} students have completed evaluations in this
                cohort.
              </p>
            ) : summary.evaluations === 0 ? (
              <p className="prism-muted-note">
                No completed performance evaluations recorded for{" "}
                {data.yearLabel}.
              </p>
            ) : (
              <div className="prism-rollup-list">
                {data.idealsCategories.map((item) => {
                  const t = Math.max(1, item.count);
                  return (
                    <div className="prism-rollup-row" key={item.category}>
                      <div className="prism-comp-label">
                        <span>{item.category}</span>
                        <small className="prism-muted-note">
                          {item.avgManagerScore !== null
                            ? `Mgr avg ${item.avgManagerScore}/5${item.avgStudentScore !== null ? ` · Self ${item.avgStudentScore}/5` : ""} (${item.count} evals)`
                            : `Suppressed (< ${data.minCohortSize} evals)`}
                        </small>
                      </div>
                      <div className="prism-stacked-track">
                        {item.novice > 0 && (
                          <div
                            style={{
                              width: `${(item.novice / t) * 100}%`,
                              background: "#94a3b8",
                            }}
                            title={`Novice: ${item.novice}`}
                          />
                        )}
                        {item.developing > 0 && (
                          <div
                            style={{
                              width: `${(item.developing / t) * 100}%`,
                              background: "#d9822b",
                            }}
                            title={`Developing: ${item.developing}`}
                          />
                        )}
                        {item.proficient > 0 && (
                          <div
                            style={{
                              width: `${(item.proficient / t) * 100}%`,
                              background: "#3b6ea5",
                            }}
                            title={`Proficient: ${item.proficient}`}
                          />
                        )}
                        {item.master > 0 && (
                          <div
                            style={{
                              width: `${(item.master / t) * 100}%`,
                              background: "#2f7a4d",
                            }}
                            title={`Master: ${item.master}`}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="prism-panel">
            <div className="prism-review-card-head">
              <div>
                <span className="eyebrow">MULTI-YEAR TRENDS</span>
                <h2>IDEALS evaluation trend across school years</h2>
              </div>
              <span className="prism-pill">Completed evaluations only</span>
            </div>
            {data.idealsYearlyTrend.length ? (
              <div className="prism-table-scroll">
                <table className="prism-score-comparison">
                  <thead>
                    <tr>
                      <th>School year</th>
                      <th>Evals</th>
                      <th>Overall avg</th>
                      {data.idealsCategories.map((c) => (
                        <th key={c.category}>{c.category}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.idealsYearlyTrend.map((row) => (
                      <tr key={row.year}>
                        <th>{row.label}</th>
                        <td>
                          {row.suppressed
                            ? `< ${data.minCohortSize}`
                            : row.evaluationCount}
                        </td>
                        <td>
                          {row.suppressed ? (
                            <span className="prism-pill">Suppressed</span>
                          ) : row.overallAvg !== null ? (
                            `${row.overallAvg}/5`
                          ) : (
                            "—"
                          )}
                        </td>
                        {data.idealsCategories.map((cat) => {
                          const found = row.categories.find(
                            (c) => c.category === cat.category,
                          );
                          return (
                            <td key={cat.category}>
                              {row.suppressed
                                ? "—"
                                : found?.avgScore !== null &&
                                    found?.avgScore !== undefined
                                  ? `${found.avgScore}/5`
                                  : "—"}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="prism-muted-note">
                No completed evaluations available to compute multi-year IDEALS
                trends yet.
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
