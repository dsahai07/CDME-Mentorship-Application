"use client";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Search,
  Users,
} from "lucide-react";
import {
  getYearEvaluationState,
  monthLabel,
  normalizeRatings,
  type Quad,
  type Student,
} from "./data";
import { academicYear, yearLabel } from "@/lib/academic-year";
import { CompetenceSnapshotChart } from "./stepper";

type DemoView = "overview" | "quads" | "goals" | "evaluations" | "history";

function MiniDonut({
  percent,
  label,
  tone = "#bb0000",
}: {
  percent: number;
  label: string;
  tone?: string;
}) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, percent)) / 100) * c;
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      className="prism-donut"
    >
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="#e6eaee"
        strokeWidth="6"
      />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke={tone}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 32 32)"
      />
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fontSize="12"
        fontWeight="700"
        fill="#24272b"
      >
        {percent}%
      </text>
    </svg>
  );
}

export function studentEvalStage(student: Student) {
  const yearState = getYearEvaluationState(student, academicYear());
  const latestEval = yearState.publishedEvaluation;
  const selfSubmitted = Boolean(yearState.selfAssessment?.submittedAt);
  const selfStarted = Boolean(yearState.selfAssessment);
  if (
    latestEval?.calibration?.managerSigned &&
    latestEval.calibration.studentSigned
  )
    return { step: 4, label: "Calibrated & Co-Signed", tone: "green" };
  if (latestEval?.outlookMeeting)
    return { step: 3, label: "Outlook 1-on-1 Scheduled", tone: "blue" };
  if (latestEval) return { step: 2, label: "Manager Review", tone: "amber" };
  if (selfSubmitted)
    return { step: 1, label: "Awaiting Manager Review", tone: "amber" };
  if (selfStarted)
    return { step: 0, label: "Self-Eval Draft", tone: "" };
  return { step: 0, label: "Not Started", tone: "" };
}

export function StudentOverviewDashboard({
  student,
  period,
  currentQuad,
  navigate,
}: {
  student: Student;
  period: string;
  currentQuad: Quad;
  navigate: (view: DemoView) => void;
}) {
  const quadEntries = Object.entries(student.quads).sort(([a], [b]) =>
    b.localeCompare(a),
  );
  const completedQuads = quadEntries.filter(
    ([, q]) => q.status !== "Draft",
  ).length;
  const totalQuads = Math.max(1, quadEntries.length);
  const quadPct = Math.round((completedQuads / totalQuads) * 100);

  const primaryGoal = student.goals[0];
  const goalApproved = Boolean(
    primaryGoal?.reviews?.some((r) => r.status === "Approved"),
  );
  const avgGoalProgress = student.goals.length
    ? Math.round(
        student.goals.reduce((s, g) => s + g.progress, 0) / student.goals.length,
      )
    : 0;

  const currentSchoolYear = academicYear();
  const yearEvalState = getYearEvaluationState(student, currentSchoolYear);
  const latestEval =
    yearEvalState.publishedEvaluation ?? student.evaluations[0];
  const competenceScores = latestEval
    ? normalizeRatings(latestEval.ratings, 3).map((v) => v ?? 3)
    : (student.competenceBaseline ?? [3, 3, 3, 3, 3, 3, 3]);

  const evalStage = studentEvalStage(student);
  const selfSubmitted = Boolean(yearEvalState.selfAssessment?.submittedAt);
  const needsCoSign = Boolean(
    yearEvalState.publishedEvaluation?.outlookMeeting &&
      yearEvalState.publishedEvaluation.calibration?.managerSigned &&
      !yearEvalState.publishedEvaluation.calibration?.studentSigned,
  );

  // Workday-style "Awaiting Your Action" inbox tasks
  const tasks: {
    id: string;
    title: string;
    detail: string;
    pill: "Action Required" | "In Review" | "Completed";
    tone: "amber" | "blue" | "green";
    cta: string;
    view: DemoView;
  }[] = [
    {
      id: "quad-task",
      title:
        currentQuad.status === "Draft"
          ? `Submit ${monthLabel(period)} Quad Chart`
          : currentQuad.status === "Submitted"
            ? `${monthLabel(period)} Quad Chart awaiting mentor feedback`
            : `${monthLabel(period)} Quad Chart reviewed`,
      detail:
        currentQuad.status === "Draft"
          ? "Complete all 4 quadrants and submit before the monthly check-in."
          : currentQuad.status === "Submitted"
            ? `Submitted to ${student.mentor} for review.`
            : "Manager feedback posted — view notes in Quad Charts.",
      pill:
        currentQuad.status === "Draft"
          ? "Action Required"
          : currentQuad.status === "Submitted"
            ? "In Review"
            : "Completed",
      tone:
        currentQuad.status === "Draft"
          ? "amber"
          : currentQuad.status === "Submitted"
            ? "blue"
            : "green",
      cta:
        currentQuad.status === "Draft" ? "Open Quad Chart" : "View Quad Chart",
      view: "quads",
    },
    ...(needsCoSign
      ? [
          {
            id: "eval-cosign",
            title: "Co-Sign Calibrated Performance Evaluation",
            detail: `${student.mentor} finalized your 1-on-1 calibration. Add your digital co-signature.`,
            pill: "Action Required" as const,
            tone: "amber" as const,
            cta: "Review & Co-Sign",
            view: "evaluations" as const,
          },
        ]
      : [
          {
            id: "eval-task",
            title: yearEvalState.publishedEvaluation
              ? `${yearLabel(currentSchoolYear)} Evaluation Completed`
              : !selfSubmitted
                ? `Complete ${yearLabel(currentSchoolYear)} Self-Evaluation`
                : `${yearLabel(currentSchoolYear)} Evaluation · ${evalStage.label}`,
            detail: yearEvalState.publishedEvaluation
              ? "Annual evaluation published for this school year (read-only summary)."
              : !selfSubmitted
                ? "Once-per-school-year rating across 7 core competencies."
                : "Track manager review, Outlook 1-on-1 schedule, and final co-sign.",
            pill: yearEvalState.publishedEvaluation
              ? ("Completed" as const)
              : !selfSubmitted
                ? ("Action Required" as const)
                : evalStage.step === 4
                  ? ("Completed" as const)
                  : ("In Review" as const),
            tone: yearEvalState.publishedEvaluation
              ? ("green" as const)
              : !selfSubmitted
                ? ("amber" as const)
                : evalStage.step === 4
                  ? ("green" as const)
                  : ("blue" as const),
            cta: yearEvalState.publishedEvaluation
              ? "View Summary"
              : yearEvalState.selfAssessment
                ? "Continue Self-Eval"
                : "Start Evaluation",
            view: "evaluations" as const,
          },
        ]),
    ...(primaryGoal
      ? [
          {
            id: "goal-task",
            title:
              primaryGoal.progress < 100
                ? `Post Progress Update: ${primaryGoal.title}`
                : `Goal Completed: ${primaryGoal.title}`,
            detail: `${primaryGoal.progress}% complete · Target ${primaryGoal.due}`,
            pill:
              primaryGoal.progress < 100
                ? ("Action Required" as const)
                : ("Completed" as const),
            tone:
              primaryGoal.progress < 100
                ? ("amber" as const)
                : ("green" as const),
            cta: "Update Goal",
            view: "goals" as const,
          },
        ]
      : [
          {
            id: "goal-create",
            title: "Draft Annual SMART Goal",
            detail: "Define your measurable engineering priority for this year.",
            pill: "Action Required" as const,
            tone: "amber" as const,
            cta: "Create SMART Goal",
            view: "goals" as const,
          },
        ]),
  ];

  const actionRequiredCount = tasks.filter(
    (t) => t.pill === "Action Required",
  ).length;

  return (
    <>
      <div className="prism-heading">
        <div>
          <p className="eyebrow">STUDENT PORTAL</p>
          <h1>Welcome back, {student.name.split(" ")[0]}.</h1>
          <p>
            {student.title} · {student.division} · Mentor: {student.mentor}
          </p>
        </div>
        <span className="prism-month">{monthLabel(period)}</span>
      </div>

      <div className="prism-portal-grid">
        {/* Workday-style Awaiting Your Action Inbox */}
        <section
          className="prism-panel prism-inbox-card"
          aria-label="Awaiting your action"
        >
          <div className="prism-review-card-head">
            <div>
              <span className="eyebrow">MY TASKS</span>
              <h2>
                <ClipboardList size={17} /> Awaiting Your Action
              </h2>
            </div>
            <span
              className={`prism-pill ${actionRequiredCount > 0 ? "amber" : "green"}`}
            >
              {actionRequiredCount > 0
                ? `${actionRequiredCount} action required`
                : "All caught up"}
            </span>
          </div>

          <div className="prism-inbox-list">
            {tasks.map((task) => (
              <div className="prism-inbox-item" key={task.id}>
                <div className="prism-inbox-copy">
                  <div className="prism-inbox-title-row">
                    <strong>{task.title}</strong>
                    <span className={`prism-pill ${task.tone}`}>
                      {task.pill === "Action Required" && (
                        <Clock3 size={11} aria-hidden="true" />
                      )}
                      {task.pill === "Completed" && (
                        <CheckCircle2 size={11} aria-hidden="true" />
                      )}
                      {task.pill}
                    </span>
                  </div>
                  <p className="prism-muted-note">{task.detail}</p>
                </div>
                <button
                  type="button"
                  className={`button small-button ${task.pill === "Action Required" ? "" : "secondary"}`}
                  onClick={() => navigate(task.view)}
                >
                  {task.cta} <ArrowRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Clean Progress & Analytics Cards */}
        <div className="prism-portal-rail">
          <article className="prism-panel prism-kpi-card">
            <div className="prism-kpi-top">
              <div>
                <span className="eyebrow">QUAD CHART STREAK</span>
                <h2>
                  {completedQuads}/{totalQuads} Months On-Time
                </h2>
                <span
                  className={`prism-pill ${
                    currentQuad.status === "Draft"
                      ? "amber"
                      : currentQuad.status === "Reviewed"
                        ? "green"
                        : "blue"
                  }`}
                >
                  {monthLabel(period).split(" ")[0]}:{" "}
                  {currentQuad.status === "Draft"
                    ? "Action Required"
                    : currentQuad.status === "Submitted"
                      ? "In Review"
                      : "Completed"}
                </span>
              </div>
              <MiniDonut
                percent={quadPct}
                label={`Quad chart completion ${quadPct}%`}
                tone="#bb0000"
              />
            </div>
          </article>

          <article className="prism-panel prism-kpi-card">
            <div className="prism-kpi-top">
              <div>
                <span className="eyebrow">ACTIVE SMART GOAL</span>
                <h2>
                  {primaryGoal
                    ? `${primaryGoal.progress}% to Target Date`
                    : "No Active Goal"}
                </h2>
                <p className="prism-muted-note">
                  {primaryGoal ? primaryGoal.title : "Add a goal from My Tasks."}
                </p>
              </div>
              <span className={`prism-pill ${goalApproved ? "green" : "amber"}`}>
                {primaryGoal
                  ? goalApproved
                    ? "Approved by Manager"
                    : "In Review"
                  : "Pending"}
              </span>
            </div>
            <div className="prism-track">
              <div
                className="prism-fill green"
                style={{
                  width: `${primaryGoal ? primaryGoal.progress : avgGoalProgress}%`,
                }}
              />
            </div>
          </article>

          <article className="prism-panel prism-kpi-card">
            <div className="prism-review-card-head">
              <div>
                <span className="eyebrow">COMPETENCE SNAPSHOT</span>
                <h2>7 Core Competencies</h2>
              </div>
              <span className="prism-pill">
                {latestEval ? "Latest Eval" : "Baseline"}
              </span>
            </div>
            <CompetenceSnapshotChart scores={competenceScores} />
          </article>
        </div>
      </div>
    </>
  );
}

export function ManagerOverviewDashboard({
  students,
  activeStudentId,
  period,
  onSelectStudent,
}: {
  students: Student[];
  activeStudentId: string;
  period: string;
  onSelectStudent: (studentId: string, targetView?: DemoView) => void;
}) {
  const [teamFilter, setTeamFilter] = useState("");
  const [query, setQuery] = useState("");

  const primaryCount = students.filter(
    (s) => (s.reporteeType ?? "Primary") === "Primary",
  ).length;
  const secondaryCount = students.length - primaryCount;

  const pendingQuadReviews = students.filter(
    (s) => s.quads[period]?.status === "Submitted",
  ).length;
  const goalsAwaitingApproval = students.reduce(
    (sum, s) =>
      sum +
      s.goals.filter((g) => !g.reviews?.some((r) => r.status === "Approved"))
        .length,
    0,
  );
  const curYear = academicYear();
  const upcomingEvals = students.filter((s) => {
    const ys = getYearEvaluationState(s, curYear);
    return (
      (Boolean(ys.selfAssessment?.submittedAt) && !ys.publishedEvaluation) ||
      Boolean(ys.publishedEvaluation && !ys.publishedEvaluation.calibration?.managerSigned)
    );
  }).length;

  const managerTeams = [
    ...new Set(
      students
        .flatMap((s) => s.division.split(" · ").map((d) => d.trim()))
        .filter(Boolean),
    ),
  ].sort();

  const teamConsistency = managerTeams.map((team) => {
    const members = students.filter((s) =>
      s.division
        .split(" · ")
        .map((d) => d.trim())
        .includes(team),
    );
    const submitted = members.filter(
      (s) => s.quads[period] && s.quads[period].status !== "Draft",
    ).length;
    return {
      team,
      count: members.length,
      submitted,
      percent: members.length ? Math.round((submitted / members.length) * 100) : 0,
    };
  });

  const filteredRoster = students.filter((s) => {
    const okTeam =
      !teamFilter ||
      s.division
        .split(" · ")
        .map((d) => d.trim())
        .includes(teamFilter);
    const q = query.trim().toLowerCase();
    const okQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.division.toLowerCase().includes(q) ||
      s.title.toLowerCase().includes(q);
    return okTeam && okQuery;
  });

  function nextActionFor(s: Student): {
    label: string;
    view: DemoView;
    urgent: boolean;
  } {
    if (s.quads[period]?.status === "Submitted") {
      return { label: "Review Quad Chart", view: "quads", urgent: true };
    }
    if (s.goals.some((g) => !g.reviews?.some((r) => r.status === "Approved"))) {
      return { label: "Approve Goal", view: "goals", urgent: true };
    }
    const ys = getYearEvaluationState(s, academicYear());
    if (
      (ys.selfAssessment?.submittedAt && !ys.publishedEvaluation) ||
      (ys.publishedEvaluation && !ys.publishedEvaluation.calibration?.managerSigned)
    ) {
      return { label: "Start Evaluation", view: "evaluations", urgent: true };
    }
    return { label: "View Workspace", view: "quads", urgent: false };
  }

  return (
    <>
      <div className="prism-heading">
        <div>
          <p className="eyebrow">MANAGER PORTAL</p>
          <h1>Team Inbox &amp; Roster</h1>
          <p>
            Focus immediately on students awaiting quad chart feedback, SMART
            goal baseline approval, or evaluation calibration.
          </p>
        </div>
        <span className="prism-month">{monthLabel(period)}</span>
      </div>

      {/* Top Summary Row */}
      <div className="prism-kpi-grid">
        <article className="prism-panel prism-kpi-card">
          <span className="eyebrow">ASSIGNED STUDENTS</span>
          <p className="prism-kpi-big">{students.length}</p>
          <div className="prism-pill-group">
            <span className="prism-pill green">{primaryCount} Primary</span>
            <span className="prism-pill">{secondaryCount} Secondary</span>
          </div>
        </article>
        <article className="prism-panel prism-kpi-card">
          <span className="eyebrow">QUAD CHARTS TO REVIEW</span>
          <p className="prism-kpi-big">{pendingQuadReviews}</p>
          <span className="prism-muted-note">
            Submitted and awaiting feedback
          </span>
        </article>
        <article className="prism-panel prism-kpi-card">
          <span className="eyebrow">GOALS AWAITING SIGN-OFF</span>
          <p className="prism-kpi-big">{goalsAwaitingApproval}</p>
          <span className="prism-muted-note">
            Baselines needing manager lock
          </span>
        </article>
        <article className="prism-panel prism-kpi-card">
          <span className="eyebrow">EVALUATIONS READY</span>
          <p className="prism-kpi-big">{upcomingEvals}</p>
          <span className="prism-muted-note">
            Self-ratings or calibration pending
          </span>
        </article>
      </div>

      {/* Team Submission Consistency */}
      <section className="prism-panel prism-consistency-card">
        <div className="prism-review-card-head">
          <div>
            <span className="eyebrow">SUBMISSION CONSISTENCY</span>
            <h2>Quad Chart Completion by CDME Team</h2>
          </div>
          <span className="prism-pill">{monthLabel(period)}</span>
        </div>
        {teamConsistency.length > 0 ? (
          <div className="prism-consistency-grid">
            {teamConsistency.map((t) => (
              <div className="prism-team-bar-card" key={t.team}>
                <div className="prism-team-bar-head">
                  <strong>{t.team}</strong>
                  <span>
                    {t.submitted}/{t.count} ({t.percent}%)
                  </span>
                </div>
                <div className="prism-track">
                  <div
                    className="prism-fill red"
                    style={{ width: `${t.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="prism-muted-note">
            No students are currently assigned to your team scope.
          </p>
        )}
      </section>

      {/* Clean Actionable Roster Table */}
      <section className="prism-panel prism-roster-panel">
        <div className="prism-review-card-head">
          <div>
            <span className="eyebrow">ASSIGNED ROSTER</span>
            <h2>
              <Users size={17} /> Students ({filteredRoster.length})
            </h2>
          </div>
          <div className="prism-roster-controls">
            <label className="prism-inline-search">
              <Search size={14} aria-hidden="true" />
              <span className="sr-only">Search roster</span>
              <input
                type="search"
                placeholder="Search student…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="prism-inline-select">
              <span className="sr-only">Filter by CDME team</span>
              <select
                aria-label="Filter roster by CDME team"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
              >
                <option value="">All CDME Teams</option>
                {managerTeams.map((team) => (
                  <option key={team} value={team}>
                    {team}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {students.length === 0 ? (
          <div className="empty-state">
            <h2>No students assigned yet.</h2>
            <p className="prism-muted-note">
              You currently have no assigned students or teams. Contact a program
              administrator to assign mentees to your account.
            </p>
          </div>
        ) : filteredRoster.length === 0 ? (
          <p className="prism-muted-note">
            No assigned students match the current filter.
          </p>
        ) : (
          <div className="prism-table-scroll">
          <table className="prism-roster-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Reportee</th>
                <th>CDME Team</th>
                <th>Quad Chart</th>
                <th>Goal Progress</th>
                <th>Eval Stage</th>
                <th>Next Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoster.map((s) => {
                const qStatus = s.quads[period]?.status ?? "Draft";
                const avgGoal = s.goals.length
                  ? Math.round(
                      s.goals.reduce((acc, g) => acc + g.progress, 0) /
                        s.goals.length,
                    )
                  : 0;
                const evalStage = studentEvalStage(s);
                const reportee = s.reporteeType ?? "Primary";
                const action = nextActionFor(s);
                return (
                  <tr
                    key={s.id}
                    className={
                      s.id === activeStudentId ? "prism-roster-active" : ""
                    }
                  >
                    <td>
                      <strong>{s.name}</strong>
                      <small className="prism-muted-note block">{s.title}</small>
                    </td>
                    <td>
                      <span
                        className={`prism-pill ${reportee === "Primary" ? "green" : ""}`}
                      >
                        {reportee}
                      </span>
                    </td>
                    <td>
                      <span className="prism-pill">{s.division}</span>
                    </td>
                    <td>
                      <span
                        className={`prism-pill ${
                          qStatus === "Reviewed"
                            ? "green"
                            : qStatus === "Submitted"
                              ? "amber"
                              : ""
                        }`}
                      >
                        {qStatus}
                      </span>
                    </td>
                    <td>
                      <div className="prism-cell-bar">
                        <span>{avgGoal}%</span>
                        <div className="prism-track">
                          <div
                            className="prism-fill green"
                            style={{ width: `${avgGoal}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`prism-pill ${evalStage.tone}`}>
                        {evalStage.label}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`button small-button ${action.urgent ? "" : "secondary"}`}
                        onClick={() => onSelectStudent(s.id, action.view)}
                      >
                        {action.label} <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>
    </>
  );
}
