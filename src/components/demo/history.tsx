/* eslint-disable @next/next/no-img-element -- Private inline note images must not pass through the public image optimizer. */
"use client";
import { useState } from "react";
import type { Goal, Student } from "./data";
import { criteria, currentPeriod, monthLabel, sevenCriteria } from "./data";
import {
  academicYear,
  inYear,
  yearLabel,
  yearOptions,
} from "@/lib/academic-year";
import {
  detailedMetrics,
  expectedMonths,
  managerComparison,
  monthlyBreakdown,
  researchCsv,
  researchFields,
  researchRows,
  teamComparison,
  type Feature,
  type ResearchRow,
} from "@/lib/prism-reporting";

export function YearSelect({
  value,
  onChange,
  years,
  unassigned = false,
}: {
  value: number;
  onChange: (year: number) => void;
  years?: number[];
  unassigned?: boolean;
}) {
  return (
    <label className="prism-field">
      Academic year
      <select
        aria-label="Academic year"
        required
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {(years ?? yearOptions()).map((y) => (
          <option key={y} value={y}>
            {yearLabel(y)}
          </option>
        ))}
        {unassigned && <option value={0}>Academic year unassigned</option>}
      </select>
    </label>
  );
}
export function Photos({
  photos,
}: {
  photos: NonNullable<Goal["progressNotes"]>[number]["photos"];
}) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <div className="prism-photos">
        {photos.map((p) => (
          <button
            type="button"
            key={p.id}
            onClick={() => setSelected(p.data)}
            aria-label={`Enlarge ${p.name}`}
          >
            <img src={p.data} alt={p.name} />
          </button>
        ))}
      </div>
      {selected && (
        <dialog
          className="prism-lightbox"
          aria-label="Progress photo"
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onCancel={() => setSelected(null)}
        >
          <button
            autoFocus
            className="button"
            onClick={() => setSelected(null)}
          >
            Close photo
          </button>
          <img src={selected} alt="Enlarged progress photo" />
        </dialog>
      )}
    </>
  );
}

function statusPillClass(status: string) {
  if (["Approved", "Submitted", "Reviewed", "Completed"].includes(status))
    return "prism-pill green";
  if (["Follow-up", "Pending review", "In progress"].includes(status))
    return "prism-pill amber";
  return "prism-pill";
}

export function ReviewHistory({ reviews }: { reviews?: Goal["reviews"] }) {
  return (
    <div className="prism-review-cards">
      {(["Manager", "Admin"] as const).map((role) => {
        const list = reviews?.filter((r) => r.role === role) ?? [];
        return (
          <section className="prism-review-card" key={role}>
            <div className="prism-review-card-head">
              <h3>{role} approval</h3>
              <span
                className={statusPillClass(
                  list.at(-1)?.status ?? "No review recorded",
                )}
              >
                {list.at(-1)?.status ?? "Pending"}
              </span>
            </div>
            {list.length ? (
              list.map((r, i) => (
                <div className="prism-review-entry" key={i}>
                  <div className="prism-review-meta">
                    <strong>{r.status}</strong>
                    <span>
                      {r.reviewer} ·{" "}
                      {new Date(r.at).toLocaleString("en-US", {
                        timeZone: "America/New_York",
                      })}
                    </span>
                  </div>
                  {r.comment && (
                    <p className="prism-preserve prism-review-comment">
                      {r.comment}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="prism-muted-note">No review recorded</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
export function ProgressHistory({ goal }: { goal: Goal }) {
  return (
    <div className="prism-progress-history">
      <div className="prism-progress-summary">
        <div className="prism-progress-summary-head">
          <h3>Current progress</h3>
          <span className={statusPillClass(goal.progress === 100 ? "Completed" : goal.progress > 0 ? "In progress" : "Draft")}>
            {goal.progress}%
          </span>
        </div>
        <progress
          max={100}
          value={goal.progress}
          aria-label="Current goal progress"
        />
      </div>
      {goal.notes && (
        <section className="prism-comment-card">
          <h4>Earlier progress notes · date not recorded</h4>
          <p className="prism-preserve">{goal.notes}</p>
        </section>
      )}
      {goal.progressNotes?.map((n) => (
        <section className="prism-comment-card" key={n.id}>
          <h4 className="prism-comment-meta">
            {new Date(n.at).toLocaleString("en-US", {
              timeZone: "America/New_York",
            })}
          </h4>
          <p className="prism-preserve">{n.text}</p>
          <Photos photos={n.photos} />
        </section>
      ))}
    </div>
  );
}

function RatingScale({ score }: { score: number | null }) {
  if (score == null) return <span className="prism-muted-note">Not recorded</span>;
  return (
    <span className="prism-rating-bars" aria-label={`${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= score ? "filled" : ""} />
      ))}
      <b>{score}/5</b>
    </span>
  );
}

export function HistoricalDetail({
  student,
  feature,
  id,
}: {
  student: Student;
  feature: Feature;
  id: string;
}) {
  let left: React.ReactNode, right: React.ReactNode;
  if (feature === "quads") {
    const q = student.quads[id];
    if (!q) return <p>Record not found or access denied.</p>;
    const original = { ...q, ...q.original };
    const quadSections = [
      ["accomplishments", "Work this month", "PROGRESS"],
      ["challenges", "Help needed", "SUPPORT"],
      ["nextSteps", "Plan for next month", "LOOKING AHEAD"],
      ["learned", "What I learned", "DISCOVERY"],
    ] as const;
    left = (
      <>
        <div className="prism-detail-header">
          <div>
            <h2>{monthLabel(id)}</h2>
            {original.project && (
              <p className="prism-detail-subtitle">{original.project}</p>
            )}
          </div>
          <span className={statusPillClass(q.status === "Draft" ? "Draft" : "Submitted")}>
            {q.status === "Draft" ? "Draft" : "Submitted"}
          </span>
        </div>
        <div className="prism-detail-quads">
          {quadSections.map(([key, label, kicker], idx) => (
            <section className={`prism-detail-quad tint-${idx}`} key={key}>
              <div className="prism-detail-quad-head">
                <span>0{idx + 1} · {kicker}</span>
                <h3>{label}</h3>
              </div>
              <p className="prism-preserve">
                {original[key] || "Not recorded"}
              </p>
            </section>
          ))}
        </div>
        {original.objectives && (
          <section className="prism-detail-extra">
            <h3>Original objectives</h3>
            <p className="prism-preserve">{original.objectives}</p>
          </section>
        )}
        {q.historicalAnswers
          ?.filter(
            (a) =>
              ![
                "worked_on",
                "need_help",
                "next_month",
                "learned",
                "objectives",
              ].includes(a.key),
          )
          .map((a, i) => (
            <section className="prism-detail-extra" key={i}>
              <h3>{a.label}</h3>
              <p className="prism-preserve">{a.body}</p>
            </section>
          ))}
        {q.photos && q.photos.length > 0 && (
          <section className="prism-detail-extra">
            <h3>Attached images ({q.photos.length})</h3>
            <Photos photos={q.photos} />
          </section>
        )}
      </>
    );
    right = (
      <>
        <div className="prism-status-banner">
          <div>
            <h3>Student completion</h3>
            <p className="prism-muted-note">
              Submission date:{" "}
              {q.submittedAt
                ? new Date(q.submittedAt).toLocaleString("en-US", {
                  timeZone: "America/New_York",
                })
                : "Not recorded"}
            </p>
          </div>
          <span className={statusPillClass(q.status === "Draft" ? "Draft" : "Submitted")}>
            {q.status === "Draft" ? "Draft" : "Submitted"}
          </span>
        </div>
        <ReviewHistory reviews={q.reviews} />
        <div className="prism-comments-section">
          <div className="prism-review-card-head">
            <h3>Reviewer comments</h3>
            <span className="prism-pill">{q.comments?.length ?? 0}</span>
          </div>
          {q.comments?.length ? (
            <div className="prism-comment-stack">
              {q.comments.map((c, i) => (
                <section className="prism-comment-card" key={i}>
                  <div className="prism-comment-meta">
                    <strong>{c.reviewer}</strong>
                    <span>
                      {new Date(c.at).toLocaleString("en-US", {
                        timeZone: "America/New_York",
                      })}
                    </span>
                  </div>
                  <p className="prism-preserve">{c.text}</p>
                </section>
              ))}
            </div>
          ) : q.feedback ? (
            <section className="prism-comment-card">
              <p className="prism-preserve">
                Earlier feedback · reviewer/date not recorded: {q.feedback}
              </p>
            </section>
          ) : (
            <p className="prism-muted-note">No reviewer comments yet.</p>
          )}
        </div>
      </>
    );
  } else if (feature === "goals") {
    const g = student.goals.find((g) => g.id === id);
    if (!g) return <p>Record not found or access denied.</p>;
    const original = g.original ?? g;
    left = (
      <>
        <div className="prism-detail-header">
          <div>
            <span className="eyebrow">SMART GOAL RECORD</span>
            <h2>{yearLabel(g.academicYear)}</h2>
          </div>
          <span className={statusPillClass(g.progress === 100 ? "Completed" : "In progress")}>
            {g.progress}% complete
          </span>
        </div>
        <div className="prism-detail-fields">
          {(
            [
              ["title", "Specific goal"],
              ["measure", "Measurable outcome"],
              ["attainable", "Attainable plan"],
              ["relevant", "Relevance"],
              ["milestones", "Milestones"],
              ["due", "Target date"],
            ] as const
          ).map(([key, label]) => (
            <section className="prism-detail-extra" key={key}>
              <h3>{label}</h3>
              <p className="prism-preserve">
                {original[key] || "Not recorded"}
              </p>
            </section>
          ))}
        </div>
      </>
    );
    right = (
      <>
        <ReviewHistory reviews={g.reviews} />
        <ProgressHistory goal={g} />
      </>
    );
  } else {
    const e = student.evaluations.find((e) => e.id === id);
    if (!e) return <p>Record not found or access denied.</p>;
    left = (
      <>
        <div className="prism-detail-header">
          <div>
            <span className="eyebrow">SELF-ASSESSMENT</span>
            <h2>{yearLabel(e.academicYear ?? academicYear(e.period))}</h2>
          </div>
          <span className="prism-pill">{monthLabel(e.period)}</span>
        </div>
        <div className="prism-rating-list">
          <h3>Student self-ratings</h3>
          {criteria.map((c, i) => (
            <div className="prism-rating-row" key={c}>
              <span>{c}</span>
              <RatingScale score={e.selfAssessment?.ratings[i] ?? null} />
            </div>
          ))}
        </div>
        <section className="prism-detail-extra">
          <h3>Student comments</h3>
          <p className="prism-preserve">
            {e.selfAssessment?.comments || "Not recorded"}
          </p>
        </section>
      </>
    );
    right = (
      <>
        <div className="prism-status-banner">
          <div>
            <h3>Student completion</h3>
            <p className="prism-muted-note">
              {e.selfAssessment
                ? `Submitted · ${new Date(e.selfAssessment.submittedAt).toLocaleString()}`
                : "Not recorded"}
            </p>
          </div>
          <span className={statusPillClass(e.selfAssessment ? "Submitted" : "Draft")}>
            {e.selfAssessment ? "Completed" : "Not recorded"}
          </span>
        </div>
        <div className="prism-rating-list">
          <h3>Manager ratings</h3>
          <p className="prism-muted-note">
            Reviewed by {e.reviewer} · {new Date(e.publishedAt).toLocaleString()}
          </p>
          {criteria.map((c, i) => (
            <div className="prism-rating-row" key={c}>
              <span>{c}</span>
              <RatingScale score={e.ratings[i]} />
            </div>
          ))}
        </div>
        <div className="prism-comment-stack">
          {[
            ["Strengths", e.strengths],
            ["Areas for improvement", e.improvement],
            ["Next steps", e.nextSteps],
          ].map(([label, value]) => (
            <section className="prism-comment-card" key={label}>
              <h3>{label}</h3>
              <p className="prism-preserve">{value}</p>
            </section>
          ))}
        </div>
        <section className="prism-review-card">
          <h3>Admin sign-off</h3>
          {e.reviews?.some((r) => r.role === "Admin") ? (
            e.reviews
              .filter((r) => r.role === "Admin")
              .map((r, i) => (
                <p key={i}>
                  {r.status} · {r.reviewer} · {r.at}
                </p>
              ))
          ) : (
            <p className="prism-muted-note">No review recorded</p>
          )}
        </section>
      </>
    );
  }
  return (
    <div className="prism-history-detail">
      <article className="prism-panel">
        <p className="eyebrow">ORIGINAL SUBMISSION</p>
        {left}
      </article>
      <aside className="prism-panel" aria-label="Status and review">
        <p className="eyebrow">STATUS & REVIEW</p>
        {right}
      </aside>
    </div>
  );
}

export function HistoricalData({
  students,
  selectedStudent,
  directBase,
}: {
  students: Student[];
  selectedStudent?: string;
  directBase?: string;
}) {
  const [year, setYear] = useState(academicYear);
  const [studentSearch, setStudentSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("");
  const [studentId, setStudentId] = useState(
    selectedStudent ?? students[0]?.id ?? "",
  );
  const [record, setRecord] = useState<{ feature: Feature; id: string } | null>(
    null,
  );
  const teams = [
    ...new Set(students.flatMap((s) => s.division.split(" · "))),
  ].filter(Boolean);
  const filteredStudents = students.filter((s) => {
    const matchesTeam =
      !teamFilter || s.division.split(" · ").includes(teamFilter);
    const q = studentSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.title.toLowerCase().includes(q) ||
      s.division.toLowerCase().includes(q);
    return matchesTeam && matchesQuery;
  });
  const student =
    students.find((s) => s.id === (selectedStudent ?? studentId)) ??
    filteredStudents[0];
  const years = yearOptions(
    students.flatMap((s) => [
      ...Object.keys(s.quads).map(academicYear),
      ...s.goals.map((g) => g.academicYear),
      ...s.evaluations.map((e) => e.academicYear ?? academicYear(e.period)),
    ]),
  );
  const open = (feature: Feature, id: string, label: string) =>
    directBase ? (
      <a
        className="button secondary"
        href={`${directBase}/${student!.id}/${feature}/${id}`}
      >
        {label}
      </a>
    ) : (
      <button
        className="button secondary"
        onClick={() => setRecord({ feature, id })}
      >
        {label}
      </button>
    );
  const yearQuads = student
    ? Object.entries(student.quads)
      .filter(([month]) => inYear(month, year))
      .sort(([a], [b]) => b.localeCompare(a))
    : [];
  const yearGoals = student
    ? student.goals.filter((g) =>
      year === 0 ? g.academicYear == null : g.academicYear === year,
    )
    : [];
  const yearEvals = student
    ? student.evaluations.filter(
      (e) => (e.academicYear ?? academicYear(e.period)) === year,
    )
    : [];
  return (
    <>
      <h1>Historical Data</h1>
      <p>Original submissions and the reviews and progress that followed.</p>
      <div className="prism-context">
        <YearSelect
          value={year}
          onChange={(y) => {
            setYear(y);
            setRecord(null);
          }}
          years={years}
          unassigned
        />
        {!selectedStudent && (
          <>
            {teams.length > 1 && (
              <label>
                Team
                <select
                  aria-label="Filter by team"
                  value={teamFilter}
                  onChange={(e) => {
                    const nextTeam = e.target.value;
                    setTeamFilter(nextTeam);
                    const nextMatch = students.find(
                      (s) =>
                        !nextTeam || s.division.split(" · ").includes(nextTeam),
                    );
                    if (nextMatch) setStudentId(nextMatch.id);
                    setRecord(null);
                  }}
                >
                  <option value="">All teams</option>
                  {teams.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {students.length > 4 && (
              <label>
                Find student
                <input
                  type="search"
                  aria-label="Search students"
                  placeholder="Type name or role…"
                  value={studentSearch}
                  onChange={(e) => {
                    const q = e.target.value;
                    setStudentSearch(q);
                    const match = students.find(
                      (s) =>
                        (!teamFilter ||
                          s.division.split(" · ").includes(teamFilter)) &&
                        (!q.trim() ||
                          s.name
                            .toLowerCase()
                            .includes(q.trim().toLowerCase())),
                    );
                    if (match) setStudentId(match.id);
                    setRecord(null);
                  }}
                />
              </label>
            )}
            <label>
              Student
              <select
                aria-label="Student"
                value={student?.id ?? ""}
                onChange={(e) => {
                  setStudentId(e.target.value);
                  setRecord(null);
                }}
              >
                {(filteredStudents.length ? filteredStudents : students).map(
                  (s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ),
                )}
              </select>
            </label>
          </>
        )}
      </div>
      {!student ? (
        <div className="empty-state">
          <h2>No students in your scope.</h2>
          <p className="prism-muted-note">
            {students.length === 0
              ? "You currently have no assigned students. An administrator can connect mentees to your account."
              : "No students match the selected filters."}
          </p>
        </div>
      ) : record ? (
        <>
          <button className="button secondary" onClick={() => setRecord(null)}>
            Back to year
          </button>
          <HistoricalDetail student={student} {...record} />
        </>
      ) : (
        <div className="prism-history-list">
          <section className="prism-panel">
            <div className="prism-review-card-head">
              <h2>Monthly Quad Charts</h2>
              <span className="prism-pill">{yearQuads.length} records</span>
            </div>
            {yearQuads.length ? (
              <div className="prism-history-cards">
                {yearQuads.map(([month, q]) => {
                  const latestReview = q.reviews?.at(-1);
                  const commentCount =
                    q.comments?.length ?? (q.feedback.trim() ? 1 : 0);
                  const preview =
                    q.original?.accomplishments || q.accomplishments || q.objectives;
                  return (
                    <div className="prism-history-card" key={month}>
                      <div className="prism-history-card-top">
                        <div>
                          {open("quads", month, monthLabel(month))}
                          {q.submittedAt && (
                            <p className="prism-muted-note">
                              Submitted{" "}
                              {new Date(q.submittedAt).toLocaleDateString(
                                "en-US",
                              )}
                            </p>
                          )}
                        </div>
                        <div className="prism-pill-group">
                          <span
                            className={statusPillClass(
                              q.status === "Draft" ? "Draft" : "Submitted",
                            )}
                          >
                            {q.status === "Draft" ? "Draft" : "Submitted"}
                          </span>
                          {latestReview && (
                            <span
                              className={statusPillClass(latestReview.status)}
                            >
                              {latestReview.status}
                            </span>
                          )}
                          {commentCount > 0 && (
                            <span className="prism-pill">
                              {commentCount}{" "}
                              {commentCount === 1 ? "comment" : "comments"}
                            </span>
                          )}
                        </div>
                      </div>
                      {preview && (
                        <p className="prism-history-snippet">{preview}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="prism-muted-note">No Quad Charts for this year.</p>
            )}
          </section>
          <section className="prism-panel">
            <div className="prism-review-card-head">
              <h2>Goals · {yearLabel(year || null)}</h2>
              <span className="prism-pill">{yearGoals.length} goals</span>
            </div>
            {yearGoals.length ? (
              <div className="prism-history-cards">
                {yearGoals.map((g) => {
                  const latestReview = g.reviews?.at(-1);
                  return (
                    <div className="prism-history-card" key={g.id}>
                      <div className="prism-history-card-top">
                        <div>
                          {open("goals", g.id, g.title)}
                          <p className="prism-muted-note">
                            Target: {g.due} · {g.progressNotes?.length ?? 0} notes
                          </p>
                        </div>
                        <div className="prism-pill-group">
                          <span
                            className={statusPillClass(
                              g.progress === 100 ? "Completed" : "In progress",
                            )}
                          >
                            {g.progress}%
                          </span>
                          {latestReview && (
                            <span
                              className={statusPillClass(latestReview.status)}
                            >
                              {latestReview.status}
                            </span>
                          )}
                        </div>
                      </div>
                      <progress
                        className="prism-mini-progress"
                        max={100}
                        value={g.progress}
                        aria-label={`${g.title} progress ${g.progress}%`}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="prism-muted-note">No goals for this year.</p>
            )}
          </section>
          {yearEvals.length > 0 && (
            <section className="prism-panel">
              <div className="prism-review-card-head">
                <h2>Performance evaluations</h2>
                <span className="prism-pill">{yearEvals.length} published</span>
              </div>
              <div className="prism-history-cards">
                {yearEvals.map((e) => {
                  const avg = (
                    e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length
                  ).toFixed(1);
                  return (
                    <div className="prism-history-card" key={e.id}>
                      <div className="prism-history-card-top">
                        <div>
                          {open("evaluations", e.id, monthLabel(e.period))}
                          <p className="prism-muted-note">
                            Reviewed by {e.reviewer}
                          </p>
                        </div>
                        <span className="prism-pill green">
                          Avg {avg} / 5
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
export function ResearchTable({
  rows,
  feature,
  download,
}: {
  rows: ResearchRow[];
  feature: Feature;
  download?: string;
}) {
  function exportCsv() {
    const url = URL.createObjectURL(
      new Blob([researchCsv(rows, feature)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `prism-${feature}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <p>
        {rows.length} anonymized records. Preview and CSV contain the same
        fields. No personal identifiers, free text, comments, or photos are
        included.
      </p>
      {download ? (
        <a className="button" href={download}>
          Export CSV
        </a>
      ) : (
        <button className="button" onClick={exportCsv}>
          Export CSV
        </button>
      )}
      <div className="prism-table-scroll">
        <table className="prism-score-comparison">
          <thead>
            <tr>
              {researchFields[feature].map((f) => (
                <th key={f}>{f}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {researchFields[feature].map((f) => (
                  <td key={f}>{r[f]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function ResearchDemo({ students }: { students: Student[] }) {
  const [year, setYear] = useState(academicYear);
  const [feature, setFeature] = useState<Feature>("quads");
  return (
    <>
      <h1>Historical Data · Research</h1>
      <div className="prism-context">
        <YearSelect
          value={year}
          onChange={setYear}
          unassigned
          years={yearOptions(
            students.flatMap((s) => [
              ...Object.keys(s.quads).map(academicYear),
              ...s.goals.map((g) => g.academicYear),
              ...s.evaluations.map(
                (e) => e.academicYear ?? academicYear(e.period),
              ),
            ]),
          )}
        />
        <label>
          Feature
          <select
            aria-label="Feature"
            value={feature}
            onChange={(e) => setFeature(e.target.value as Feature)}
          >
            <option value="quads">Quad Charts</option>
            <option value="goals">Goal Setting</option>
            <option value="evaluations">Performance Evaluation</option>
          </select>
        </label>
      </div>
      <ResearchTable
        rows={researchRows(students, year, feature)}
        feature={feature}
      />
    </>
  );
}

export function DonutGauge({
  percent,
  label,
  tone = "#bb0000",
}: {
  percent: number;
  label: string;
  tone?: string;
}) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, percent)) / 100) * c;
  return (
    <svg
      width="72"
      height="72"
      viewBox="0 0 72 72"
      role="img"
      aria-label={label}
      className="prism-donut"
    >
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        stroke="#e6eaee"
        strokeWidth="7"
      />
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        stroke={tone}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 36 36)"
      />
      <text
        x="36"
        y="40"
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="#24272b"
      >
        {percent}%
      </text>
    </svg>
  );
}

export function ManagementOverview({
  students,
  expected,
  studentLinkBase,
  onAddAdminNote,
}: {
  students: Student[];
  expected?: Record<string, string[]>;
  studentLinkBase?: string;
  onAddAdminNote?: (studentId: string, month: string, note: string) => void;
}) {
  const [team, setTeam] = useState("");
  const [year, setYear] = useState(academicYear);
  const [manager, setManager] = useState("");
  const [studentQuery, setStudentQuery] = useState("");
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [localAdminNotes, setLocalAdminNotes] = useState<
    Record<string, { author: string; at: string; text: string }[]>
  >({});

  const expectedMap =
    expected ??
    Object.fromEntries(
      students.map((s) => [s.id, expectedMonths(year, currentPeriod())]),
    );
  const group = students.filter(
    (s) =>
      (!team || s.division.split(" · ").includes(team)) &&
      (!manager || s.mentor.split(" · ").includes(manager)),
  );
  const metrics = detailedMetrics(group, year, expectedMap);
  const monthly = monthlyBreakdown(group, year, expectedMap);
  const teams = teamComparison(students, year, expectedMap, manager);
  const managers = managerComparison(group, year, expectedMap);
  const allTeamNames = [
    ...new Set(students.flatMap((s) => s.division.split(" · "))),
  ]
    .filter(Boolean)
    .sort();
  const availableManagers = [
    ...new Set(
      students
        .filter((s) => !team || s.division.split(" · ").includes(team))
        .flatMap((s) => s.mentor.split(" · ")),
    ),
  ]
    .filter(Boolean)
    .sort();
  const allManagerNames = [
    ...new Set([
      ...availableManagers,
      ...students.flatMap((s) => s.mentor.split(" · ")),
    ]),
  ]
    .filter(Boolean)
    .sort();

  const visibleRows = group.filter((s) => {
    const q = studentQuery.trim().toLowerCase();
    return (
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.division.toLowerCase().includes(q) ||
      s.mentor.toLowerCase().includes(q)
    );
  });
  const maxExpected = Math.max(1, ...monthly.map((m) => m.expected));

  // Competence rollup across the 7 core criteria (1-4 scale)
  const competenceRollup = sevenCriteria.map((criterion, idx) => {
    const counts = { novice: 0, developing: 0, proficient: 0, master: 0 };
    for (const s of group) {
      const evalInYear = s.evaluations.find(
        (e) => (e.academicYear ?? academicYear(e.period)) === year,
      );
      const score = evalInYear
        ? evalInYear.ratings[idx]
        : s.competenceBaseline?.[idx];
      if (!score) continue;
      if (score <= 1) counts.novice++;
      else if (score === 2) counts.developing++;
      else if (score === 3) counts.proficient++;
      else counts.master++;
    }
    const total =
      counts.novice + counts.developing + counts.proficient + counts.master;
    return { criterion, ...counts, total };
  });

  // Operational blockers feed ("Need help with" / challenges)
  const blockers = group
    .flatMap((s) =>
      Object.entries(s.quads)
        .filter(([month]) => inYear(month, year))
        .map(([month, q]) => ({
          key: `${s.id}:${month}`,
          student: s,
          month,
          quad: q,
        })),
    )
    .filter(
      (b) =>
        b.quad.challenges.trim() &&
        !b.quad.challenges.toLowerCase().includes("no active blockers"),
    )
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 8);

  // HR & Continuation Roster
  const hrRows = group.flatMap((s) =>
    s.evaluations
      .filter((e) => (e.academicYear ?? academicYear(e.period)) === year)
      .map((e) => {
        const avg = (
          e.ratings.reduce((sum, n) => sum + n, 0) / e.ratings.length
        ).toFixed(1);
        const managerSigned = Boolean(e.calibration?.managerSigned);
        const studentSigned = Boolean(e.calibration?.studentSigned);
        const dualSigned = managerSigned && studentSigned;
        const continuation = dualSigned
          ? e.calibration?.continueNextSemester
            ? "Continuing Next Semester"
            : "Completing Term"
          : "Pending Dual Sign-Off";
        return {
          id: e.id,
          studentName: s.name,
          team: s.division || "—",
          mentor: s.mentor || "—",
          period: monthLabel(e.period),
          avgScore: avg,
          managerSigned,
          studentSigned,
          dualSigned,
          continuation,
          notes: e.calibration?.continuationNotes || "",
        };
      }),
  );

  function exportHrCsv() {
    const headers = [
      "Student",
      "CDME Team",
      "Manager",
      "Period",
      "Avg Score",
      "Manager Signed",
      "Student Signed",
      "Continuation Status",
      "Notes",
    ];
    const q = (v: string | boolean) =>
      `"${String(v).replace(/"/g, '""')}"`;
    const csv = [
      headers.map(q).join(","),
      ...hrRows.map((r) =>
        [
          r.studentName,
          r.team,
          r.mentor,
          r.period,
          r.avgScore,
          r.managerSigned ? "Yes" : "No",
          r.studentSigned ? "Yes" : "No",
          r.continuation,
          r.notes,
        ]
          .map(q)
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `cdme-hr-continuation-${yearLabel(year)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <div className="prism-admin-header">
        <div>
          <span className="eyebrow">ORGANIZATION ANALYTICS</span>
          <h1>Organization progression</h1>
          <p className="prism-muted-note">
            {group.length} students in this group. Expected submissions cover
            opened monthly periods since first recorded participation, through
            the current month.
          </p>
        </div>
      </div>

      {/* Single Cascading Filter Bar */}
      <div className="prism-context">
        <label>
          CDME team
          <select
            aria-label="CDME team"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
          >
            <option value="">All teams</option>
            {allTeamNames.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <YearSelect
          value={year}
          onChange={setYear}
          years={yearOptions(
            students.flatMap((s) => [
              ...Object.keys(s.quads).map(academicYear),
              ...s.goals.map((g) => g.academicYear),
              ...s.evaluations.map(
                (e) => e.academicYear ?? academicYear(e.period),
              ),
            ]),
          )}
        />
        <label>
          Manager
          <select
            aria-label="Manager"
            value={manager}
            onChange={(e) => setManager(e.target.value)}
          >
            <option value="">All managers</option>
            {[
              ...new Set([
                ...(team ? availableManagers : allManagerNames),
                ...(manager ? [manager] : []),
              ]),
            ]
              .sort()
              .map((m) => (
                <option key={m}>{m}</option>
              ))}
          </select>
        </label>
        {(team || manager) && (
          <button
            type="button"
            className="button secondary small-button"
            onClick={() => {
              setTeam("");
              setManager("");
            }}
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Graphic KPI Cards */}
      <div className="prism-kpi-grid">
        <article className="prism-panel prism-kpi-card">
          <div className="prism-kpi-top">
            <div>
              <span className="eyebrow">MONTHLY REFLECTIONS</span>
              <h2>Quad Chart completion</h2>
              <p className="prism-kpi-main">
                {metrics.submitted} of {metrics.expected} expected submissions (
                {metrics.percent}%)
              </p>
            </div>
            <DonutGauge
              percent={metrics.percent}
              label={`Quad Chart completion ${metrics.percent}%`}
              tone="#bb0000"
            />
          </div>
          <div className="prism-pill-group">
            <span className="prism-pill green">
              {metrics.reviewed} reviewed
            </span>
            <span className="prism-pill amber">
              {metrics.pendingReview} awaiting review
            </span>
            {metrics.followUp > 0 && (
              <span className="prism-pill amber">
                {metrics.followUp} follow-up
              </span>
            )}
            <span className="prism-pill">{metrics.drafts} draft</span>
          </div>
          {!metrics.expected && (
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
                {metrics.completedGoals} of {metrics.goals} goals completed
              </p>
              <p className="prism-muted-note">
                {metrics.progress}% average progress
              </p>
            </div>
            <DonutGauge
              percent={metrics.progress}
              label={`Average goal progress ${metrics.progress}%`}
              tone="#2f7a4d"
            />
          </div>
          <div className="prism-pill-group">
            <span className="prism-pill green">
              {metrics.goalCompletionRate}% completion rate
            </span>
            <span className="prism-pill">
              {metrics.approvedGoals} mentor-approved
            </span>
            <span className="prism-pill">
              {metrics.progressNotes} progress notes
            </span>
          </div>
        </article>

        <article className="prism-panel prism-kpi-card">
          <div className="prism-kpi-top">
            <div>
              <span className="eyebrow">EVALUATIONS</span>
              <h2>Completed performance evaluations</h2>
              <p className="prism-kpi-big">{metrics.evaluations}</p>
            </div>
            <div className="prism-rating-box">
              <small>AVG MANAGER SCORE</small>
              <strong>
                {metrics.avgManagerRating ?? "—"}
                <span>/5</span>
              </strong>
            </div>
          </div>
          <div className="prism-pill-group">
            <span className="prism-pill">
              {metrics.evalCoverage} / {group.length} students evaluated
            </span>
            {metrics.avgStudentRating !== null && (
              <span className="prism-pill">
                Self-rating avg: {metrics.avgStudentRating}/5
              </span>
            )}
          </div>
        </article>

        <article className="prism-panel prism-kpi-card">
          <div className="prism-kpi-top">
            <div>
              <span className="eyebrow">MENTORSHIP PULSE</span>
              <h2>Review &amp; feedback rate</h2>
              <p className="prism-kpi-big">{metrics.reviewRate}%</p>
            </div>
            <DonutGauge
              percent={metrics.reviewRate}
              label={`Review rate ${metrics.reviewRate}%`}
              tone="#3b6ea5"
            />
          </div>
          <div className="prism-pill-group">
            <span className="prism-pill">
              {metrics.totalComments} reflection comments
            </span>
            <span className="prism-pill">
              {managers.length} active {managers.length === 1 ? "mentor" : "mentors"}
            </span>
          </div>
        </article>
      </div>

      {/* Graphic Charts Row: Monthly Trend + Team Comparisons */}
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
          {monthly.length ? (
            <div className="prism-bar-chart" role="region" aria-label="Monthly completion chart">
              <div className="prism-bars">
                {monthly.map((m) => {
                  const totalH = Math.round((m.expected / maxExpected) * 140);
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
                      <div className="prism-bar-stack" style={{ height: 140 }}>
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
            <span className="prism-muted-note">Click a team to filter</span>
          </div>
          {teams.length ? (
            <div className="prism-team-bars">
              {teams.map((t) => {
                const isSelected = team === t.team;
                return (
                  <button
                    type="button"
                    key={t.team}
                    className={`prism-team-bar-card ${isSelected ? "selected" : ""}`}
                    onClick={() =>
                      setTeam(isSelected || t.team === "Unassigned" ? "" : t.team)
                    }
                  >
                    <div className="prism-team-bar-head">
                      <strong>{t.team}</strong>
                      <span>
                        {t.studentCount}{" "}
                        {t.studentCount === 1 ? "student" : "students"} ·{" "}
                        {t.evaluations} evals
                      </span>
                    </div>
                    <div className="prism-compare-metrics">
                      <div>
                        <small>Quad Charts: {t.percent}% ({t.submitted}/{t.expected})</small>
                        <div className="prism-track">
                          <div
                            className="prism-fill red"
                            style={{ width: `${t.percent}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <small>Reviewed: {t.reviewRate}%</small>
                        <div className="prism-track">
                          <div
                            className="prism-fill blue"
                            style={{ width: `${t.reviewRate}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <small>Goal progress: {t.progress}%</small>
                        <div className="prism-track">
                          <div
                            className="prism-fill green"
                            style={{ width: `${t.progress}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="prism-muted-note">No team data for this selection.</p>
          )}
        </section>
      </div>

      {/* Competence Rollup (7 Criteria) & Operational Blockers Feed */}
      <div className="prism-charts-grid">
        <section className="prism-panel">
          <div className="prism-review-card-head">
            <div>
              <span className="eyebrow">COMPETENCE &amp; GOAL ROLLUPS</span>
              <h2>7-Criteria Competence Distribution</h2>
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
          <div className="prism-rollup-list">
            {competenceRollup.map((item) => {
              const t = Math.max(1, item.total);
              return (
                <div className="prism-rollup-row" key={item.criterion}>
                  <div className="prism-comp-label">
                    <span>{item.criterion}</span>
                    <small className="prism-muted-note">
                      {item.total} {item.total === 1 ? "record" : "records"}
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
        </section>

        <section className="prism-panel">
          <div className="prism-review-card-head">
            <div>
              <span className="eyebrow">OPERATIONAL BLOCKERS FEED</span>
              <h2>Recent &ldquo;Need help with&rdquo; Entries</h2>
            </div>
            <span className="prism-pill amber">{blockers.length} flagged</span>
          </div>
          {blockers.length ? (
            <div className="prism-blocker-list">
              {blockers.map((b) => {
                const notes = [
                  ...(b.quad.adminNotes ?? []),
                  ...(localAdminNotes[b.key] ?? []),
                ];
                const isReplying = replyTarget === b.key;
                return (
                  <div className="prism-blocker-item" key={b.key}>
                    <div className="prism-blocker-top">
                      <strong>
                        {b.student.name} · {monthLabel(b.month)}
                      </strong>
                      <span className="prism-pill">
                        {b.student.division || "CDME"}
                      </span>
                    </div>
                    <p>{b.quad.challenges}</p>
                    {notes.map((n, i) => (
                      <div className="prism-admin-reply" key={i}>
                        <strong>{n.author}:</strong> {n.text}
                      </div>
                    ))}
                    {isReplying ? (
                      <form
                        className="prism-inline-reply-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!replyDraft.trim()) return;
                          if (onAddAdminNote) {
                            onAddAdminNote(
                              b.student.id,
                              b.month,
                              replyDraft.trim(),
                            );
                          } else {
                            setLocalAdminNotes((prev) => ({
                              ...prev,
                              [b.key]: [
                                ...(prev[b.key] ?? []),
                                {
                                  author: "Management Admin",
                                  at: new Date().toISOString(),
                                  text: replyDraft.trim(),
                                },
                              ],
                            }));
                          }
                          setReplyDraft("");
                          setReplyTarget(null);
                        }}
                      >
                        <input
                          aria-label={`Admin note for ${b.student.name}`}
                          placeholder="Add facility or admin intervention note…"
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                        />
                        <button type="submit" className="button small-button">
                          Save note
                        </button>
                        <button
                          type="button"
                          className="button secondary small-button"
                          onClick={() => {
                            setReplyTarget(null);
                            setReplyDraft("");
                          }}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="button secondary small-button"
                        onClick={() => {
                          setReplyTarget(b.key);
                          setReplyDraft("");
                        }}
                      >
                        Add Admin Note
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="prism-muted-note">
              No active blockers flagged for this selection.
            </p>
          )}
        </section>
      </div>

      {/* Manager Review Load */}
      {managers.length > 0 && (
        <section className="prism-panel prism-manager-section">
          <div className="prism-review-card-head">
            <div>
              <span className="eyebrow">MENTOR WORKLOAD</span>
              <h2>Manager review coverage</h2>
            </div>
            <span className="prism-pill">{managers.length} mentors</span>
          </div>
          <div className="prism-manager-grid">
            {managers.map((m) => (
              <div className="prism-manager-card" key={m.manager}>
                <div className="prism-team-bar-head">
                  <strong>{m.manager}</strong>
                  <span>{m.studentCount} mentees</span>
                </div>
                <div className="prism-compare-metrics">
                  <div>
                    <small>Submissions: {m.percent}%</small>
                    <div className="prism-track">
                      <div
                        className="prism-fill red"
                        style={{ width: `${m.percent}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <small>
                      Reviewed: {m.reviewRate}% ({m.pendingReview} awaiting)
                    </small>
                    <div className="prism-track">
                      <div
                        className="prism-fill green"
                        style={{ width: `${m.reviewRate}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* HR & Continuation Export Table */}
      <section className="prism-panel prism-student-breakdown">
        <div className="prism-review-card-head">
          <div>
            <span className="eyebrow">HR &amp; CONTINUATION ROSTER</span>
            <h2>Finalized Evaluations &amp; Semester Continuation</h2>
          </div>
          <button
            type="button"
            className="button"
            disabled={hrRows.length === 0}
            onClick={exportHrCsv}
          >
            Export HR Continuation Roster (CSV)
          </button>
        </div>
        {hrRows.length ? (
          <div className="prism-table-scroll">
            <table className="prism-score-comparison">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>CDME Team</th>
                  <th>Period</th>
                  <th>Avg Score</th>
                  <th>Dual Signatures</th>
                  <th>Continuation Status</th>
                </tr>
              </thead>
              <tbody>
                {hrRows.map((r) => (
                  <tr key={r.id}>
                    <th>{r.studentName}</th>
                    <td>{r.team}</td>
                    <td>{r.period}</td>
                    <td>{r.avgScore} / 5</td>
                    <td>
                      <span
                        className={`prism-pill ${r.dualSigned ? "green" : "amber"}`}
                      >
                        {r.dualSigned
                          ? "Manager & Student Signed"
                          : "Awaiting Co-Sign"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`prism-pill ${r.continuation === "Continuing Next Semester"
                          ? "green"
                          : "amber"
                          }`}
                      >
                        {r.continuation}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="prism-muted-note">
            No published evaluations recorded in this academic year yet.
          </p>
        )}
      </section>

      {/* Detailed Student Table */}
      <section className="prism-panel prism-student-breakdown">
        <div className="prism-review-card-head">
          <div>
            <span className="eyebrow">INDIVIDUAL BREAKDOWN</span>
            <h2>Student progression</h2>
          </div>
          <label className="prism-inline-search">
            <span className="sr-only">Filter student breakdown</span>
            <input
              type="search"
              placeholder="Search student, team, or mentor…"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
            />
          </label>
        </div>
        <div className="prism-table-scroll">
          <table className="prism-score-comparison">
            <thead>
              <tr>
                <th>Student</th>
                <th>Team &amp; Mentor</th>
                <th>Quad Charts</th>
                <th>Goal progress</th>
                <th>Evaluations</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((s) => {
                const m = detailedMetrics([s], year, expectedMap);
                return (
                  <tr key={s.id}>
                    <th>
                      {studentLinkBase ? (
                        <a className="text-link" href={`${studentLinkBase}/${s.id}`}>
                          {s.name}
                        </a>
                      ) : (
                        s.name
                      )}
                    </th>
                    <td className="prism-muted-cell">
                      {s.division || "—"} · {s.mentor || "Unassigned"}
                    </td>
                    <td>
                      <div className="prism-cell-bar">
                        <span>
                          {m.submitted} / {m.expected} ({m.percent}%)
                        </span>
                        <div className="prism-track">
                          <div
                            className="prism-fill red"
                            style={{ width: `${m.percent}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="prism-cell-bar">
                        <span>{m.progress}%</span>
                        <div className="prism-track">
                          <div
                            className="prism-fill green"
                            style={{ width: `${m.progress}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>{m.evaluations}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
