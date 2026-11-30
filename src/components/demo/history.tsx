/* eslint-disable @next/next/no-img-element -- Private inline note images must not pass through the public image optimizer. */
"use client";
import { useState } from "react";
import type { Goal, Student } from "./data";
import { criteria, currentPeriod, monthLabel } from "./data";
import {
  academicYear,
  inYear,
  yearLabel,
  yearOptions,
} from "@/lib/academic-year";
import {
  expectedMonths,
  groupMetrics,
  researchCsv,
  researchFields,
  researchRows,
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
export function ReviewHistory({ reviews }: { reviews?: Goal["reviews"] }) {
  return (
    <>
      {(["Manager", "Admin"] as const).map((role) => (
        <section key={role}>
          <h3>{role} approval</h3>
          {reviews?.some((r) => r.role === role) ? (
            reviews
              .filter((r) => r.role === role)
              .map((r, i) => (
                <div key={i}>
                  <strong>{r.status}</strong>
                  <p>
                    {r.reviewer} ·{" "}
                    {new Date(r.at).toLocaleString("en-US", {
                      timeZone: "America/New_York",
                    })}
                  </p>
                  <p className="prism-preserve">{r.comment}</p>
                </div>
              ))
          ) : (
            <p>No review recorded</p>
          )}
        </section>
      ))}
    </>
  );
}
export function ProgressHistory({ goal }: { goal: Goal }) {
  return (
    <>
      <h3>Current progress · {goal.progress}%</h3>
      <progress
        max={100}
        value={goal.progress}
        aria-label="Current goal progress"
      />
      {goal.notes && (
        <section>
          <h4>Earlier progress notes · date not recorded</h4>
          <p className="prism-preserve">{goal.notes}</p>
        </section>
      )}
      {goal.progressNotes?.map((n) => (
        <section key={n.id}>
          <h4>
            {new Date(n.at).toLocaleString("en-US", {
              timeZone: "America/New_York",
            })}
          </h4>
          <p className="prism-preserve">{n.text}</p>
          <Photos photos={n.photos} />
        </section>
      ))}
    </>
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
    left = (
      <>
        <h2>{monthLabel(id)}</h2>
        <p>{original.project}</p>
        {(
          [
            ["accomplishments", "Work this month"],
            ["challenges", "Help needed"],
            ["nextSteps", "Plan for next month"],
            ["learned", "What I learned"],
          ] as const
        ).map(([key, label]) => (
          <section key={key}>
            <h3>{label}</h3>
            <p className="prism-preserve">{original[key] || "Not recorded"}</p>
          </section>
        ))}
        {original.objectives && (
          <section>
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
            <section key={i}>
              <h3>{a.label}</h3>
              <p className="prism-preserve">{a.body}</p>
            </section>
          ))}
      </>
    );
    right = (
      <>
        <h3>Student completion</h3>
        <p>{q.status === "Draft" ? "Draft" : "Submitted"}</p>
        <p>
          Submission date:{" "}
          {q.submittedAt
            ? new Date(q.submittedAt).toLocaleString()
            : "Not recorded"}
        </p>
        <ReviewHistory reviews={q.reviews} />
        <h3>Reviewer comments</h3>
        {q.comments?.map((c, i) => (
          <section key={i}>
            <strong>
              {c.reviewer} · {new Date(c.at).toLocaleString()}
            </strong>
            <p className="prism-preserve">{c.text}</p>
          </section>
        ))}
        {q.feedback && !q.comments?.length && (
          <p className="prism-preserve">
            Earlier feedback · reviewer/date not recorded: {q.feedback}
          </p>
        )}
      </>
    );
  } else if (feature === "goals") {
    const g = student.goals.find((g) => g.id === id);
    if (!g) return <p>Record not found or access denied.</p>;
    const original = g.original ?? g;
    left = (
      <>
        <h2>{yearLabel(g.academicYear)}</h2>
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
          <section key={key}>
            <h3>{label}</h3>
            <p className="prism-preserve">{original[key] || "Not recorded"}</p>
          </section>
        ))}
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
        <h2>{yearLabel(e.academicYear ?? academicYear(e.period))}</h2>
        <h3>Student self-ratings</h3>
        {criteria.map((c, i) => (
          <p key={c}>
            {c}: {e.selfAssessment?.ratings[i] ?? "Not recorded"}
          </p>
        ))}
        <h3>Student comments</h3>
        <p className="prism-preserve">
          {e.selfAssessment?.comments || "Not recorded"}
        </p>
      </>
    );
    right = (
      <>
        <h3>Student completion</h3>
        <p>
          {e.selfAssessment
            ? `Submitted · ${new Date(e.selfAssessment.submittedAt).toLocaleString()}`
            : "Not recorded"}
        </p>
        <h3>Manager ratings</h3>
        {criteria.map((c, i) => (
          <p key={c}>
            {c}: {e.ratings[i]}
          </p>
        ))}
        <p>
          Reviewed by {e.reviewer} · {new Date(e.publishedAt).toLocaleString()}
        </p>
        {[
          ["Strengths", e.strengths],
          ["Areas for improvement", e.improvement],
          ["Next steps", e.nextSteps],
        ].map(([label, value]) => (
          <section key={label}>
            <h3>{label}</h3>
            <p className="prism-preserve">{value}</p>
          </section>
        ))}
        <h3>Admin sign-off</h3>
        {e.reviews
          ?.filter((r) => r.role === "Admin")
          .map((r, i) => (
            <p key={i}>
              {r.status} · {r.reviewer} · {r.at}
            </p>
          ))}
        {!e.reviews?.some((r) => r.role === "Admin") && (
          <p>No review recorded</p>
        )}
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
  const [studentId, setStudentId] = useState(
    selectedStudent ?? students[0]?.id ?? "",
  );
  const [record, setRecord] = useState<{ feature: Feature; id: string } | null>(
    null,
  );
  const student = students.find((s) => s.id === (selectedStudent ?? studentId));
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
          <label>
            Student
            <select
              aria-label="Student"
              value={studentId}
              onChange={(e) => {
                setStudentId(e.target.value);
                setRecord(null);
              }}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!student ? (
        <p>No students in your scope.</p>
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
            <h2>Monthly Quad Charts</h2>
            {Object.entries(student.quads)
              .filter(([month]) => inYear(month, year))
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([month]) => (
                <div key={month}>{open("quads", month, monthLabel(month))}</div>
              ))}
            {!Object.keys(student.quads).some((m) => inYear(m, year)) && (
              <p>No Quad Charts for this year.</p>
            )}
          </section>
          <section className="prism-panel">
            <h2>Goals · {yearLabel(year || null)}</h2>
            {student.goals
              .filter((g) =>
                year === 0 ? g.academicYear == null : g.academicYear === year,
              )
              .map((g) => (
                <div key={g.id}>{open("goals", g.id, g.title)}</div>
              ))}
            {!student.goals.some((g) =>
              year === 0 ? g.academicYear == null : g.academicYear === year,
            ) && <p>No goals for this year.</p>}
          </section>
          {student.evaluations.some(
            (e) => (e.academicYear ?? academicYear(e.period)) === year,
          ) && (
            <section className="prism-panel">
              <h2>Performance evaluations</h2>
              {student.evaluations
                .filter(
                  (e) => (e.academicYear ?? academicYear(e.period)) === year,
                )
                .map((e) => (
                  <div key={e.id}>
                    {open("evaluations", e.id, monthLabel(e.period))}
                  </div>
                ))}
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
export function ManagementOverview({
  students,
  expected,
}: {
  students: Student[];
  expected?: Record<string, string[]>;
}) {
  const [year, setYear] = useState(academicYear);
  const [team, setTeam] = useState("");
  const [manager, setManager] = useState("");
  const group = students.filter(
    (s) =>
      (!team || s.division.split(" · ").includes(team)) &&
      (!manager || s.mentor.split(" · ").includes(manager)),
  );
  const metrics = groupMetrics(
    group,
    year,
    expected ??
      Object.fromEntries(
        group.map((s) => [s.id, expectedMonths(year, currentPeriod())]),
      ),
  );
  return (
    <>
      <h1>Organization progression</h1>
      <div className="prism-context">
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
          CDME team
          <select
            aria-label="CDME team"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
          >
            <option value="">All teams</option>
            {[...new Set(students.flatMap((s) => s.division.split(" · ")))]
              .filter(Boolean)
              .map((t) => (
                <option key={t}>{t}</option>
              ))}
          </select>
        </label>
        <label>
          Manager
          <select
            aria-label="Manager"
            value={manager}
            onChange={(e) => setManager(e.target.value)}
          >
            <option value="">All managers</option>
            {[...new Set(students.flatMap((s) => s.mentor.split(" · ")))]
              .filter(Boolean)
              .map((m) => (
                <option key={m}>{m}</option>
              ))}
          </select>
        </label>
      </div>
      <p>
        {group.length} students in this group. Expected submissions cover opened
        monthly periods since first recorded participation, through the current
        month.
      </p>
      <div className="prism-feature-grid">
        <article className="prism-panel">
          <h2>Quad Chart completion</h2>
          <p>
            {metrics.submitted} of {metrics.expected} expected submissions (
            {metrics.percent}%)
          </p>
          {!metrics.expected && (
            <small>No submissions expected for this selection.</small>
          )}
        </article>
        <article className="prism-panel">
          <h2>Goal progress</h2>
          <p>
            {metrics.completedGoals} of {metrics.goals} goals completed
          </p>
          <p>{metrics.progress}% average progress</p>
        </article>
        <article className="prism-panel">
          <h2>Completed performance evaluations</h2>
          <p>{metrics.evaluations}</p>
        </article>
      </div>
      <div className="prism-table-scroll">
        <table className="prism-score-comparison">
          <thead>
            <tr>
              <th>Student</th>
              <th>Quad Charts</th>
              <th>Goal progress</th>
              <th>Evaluations</th>
            </tr>
          </thead>
          <tbody>
            {group.map((s) => {
              const m = groupMetrics(
                [s],
                year,
                expected ?? { [s.id]: expectedMonths(year, currentPeriod()) },
              );
              return (
                <tr key={s.id}>
                  <th>{s.name}</th>
                  <td>
                    {m.submitted} / {m.expected} ({m.percent}%)
                  </td>
                  <td>{m.progress}%</td>
                  <td>{m.evaluations}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
