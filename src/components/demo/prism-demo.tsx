"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  GraduationCap,
  LayoutDashboard,
  Lock,
  PanelsTopLeft,
  Plus,
  RotateCcw,
  Target,
  Video,
} from "lucide-react";
import {
  blankEvaluation,
  blankQuad,
  blankSelfAssessment,
  coreCompetencies,
  criteria,
  currentPeriod,
  getYearEvaluationState,
  monthLabel,
  normalizeRatings,
  quadFields,
  ratingLevels,
  type Goal,
  type Student,
} from "./data";
import {
  getSnapshot,
  resetDemo,
  serverSnapshot,
  subscribe,
  updateStudent,
} from "./store";
import "./prism.css";
import {
  academicYear,
  parseSchoolYear,
  schoolYearKey,
  yearLabel,
  yearOptions,
} from "@/lib/academic-year";
import {
  HistoricalData,
  ManagementOverview,
  ResearchDemo,
  YearSelect,
  ReviewHistory,
  ProgressHistory,
} from "./history";
import { ResearchOverview } from "./research-overview";
import { buildResearchAnalytics, expectedMonths } from "@/lib/prism-reporting";
import { ProgressNote } from "./progress-note";
import {
  QuadAttachmentsField,
  QuadAttachmentsGallery,
} from "@/components/quad/quad-attachments";
import { GoalTimelineChart, WorkflowStepper } from "./stepper";
import {
  CompetencyInfoButton,
  SingleCriterionRating,
} from "./competency-info";
import {
  ManagerOverviewDashboard,
  StudentOverviewDashboard,
} from "./overview-dashboards";

type View = "overview" | "quads" | "goals" | "evaluations" | "history";
type Role = "student" | "staff" | "management" | "researcher";
const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "quads", label: "Quad charts", icon: PanelsTopLeft },
  { id: "goals", label: "Goal setting", icon: Target },
  { id: "evaluations", label: "Performance evaluations", icon: ClipboardCheck },
  { id: "history", label: "Historical Data", icon: ClipboardCheck },
] as const;

export function PrismDemo() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, serverSnapshot);
  const [view, setView] = useState<View>("overview");
  const [role, setRole] = useState<Role>("student");
  const [managerName, setManagerName] = useState("Jordan Ellis");
  const [studentId, setStudentId] = useState("alex");
  const [period, setPeriod] = useState(currentPeriod);
  const [notice, setNotice] = useState("");
  const [resetting, setResetting] = useState(false);
  if (!snapshot)
    return (
      <main className="prism-loading">
        <p className="eyebrow">CDME PRISM</p>
        <h1>Opening your workspace…</h1>
      </main>
    );
  const availableManagers = [
    ...new Set([
      ...snapshot.data.students.flatMap((s) =>
        s.mentor.split(" · ").map((m) => m.trim()),
      ),
      "Taylor Chen",
    ]),
  ]
    .filter(Boolean)
    .sort();
  const visibleStudents =
    role === "staff"
      ? snapshot.data.students.filter((s) =>
          s.mentor
            .split(" · ")
            .map((m) => m.trim())
            .includes(managerName),
        )
      : snapshot.data.students;
  const activeStudent =
    role === "staff"
      ? (visibleStudents.find((s) => s.id === studentId) ?? visibleStudents[0])
      : (snapshot.data.students.find((s) => s.id === studentId) ??
        snapshot.data.students[0]);
  const student = activeStudent;
  const currentQuad = student ? (student.quads[period] ?? blankQuad()) : blankQuad();
  const navigate = (next: View) => {
    setView(next);
    setNotice("");
  };
  const switchRole = (nextRole: Role) => {
    setRole(nextRole);
    if (nextRole === "management" || nextRole === "researcher") {
      setView("overview");
    } else if (role === "researcher" || role === "management") {
      setView("overview");
    }
    setNotice("");
  };
  function exportDemo() {
    const blob = new Blob([JSON.stringify(snapshot!.data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cdme-prism-demo.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Demo data exported.");
  }
  return (
    <div className="prism">
      <a className="skip-link" href="#prism-main">
        Skip to content
      </a>
      <aside className="prism-sidebar" aria-label="Workspace navigation">
        <Link
          className="prism-brand"
          href="/"
          aria-label="CDME PRISM home"
          onClick={() => navigate("overview")}
        >
          <span className="prism-mark">P</span>
          <span>
            <strong>
              CDME <b>PRISM</b>
            </strong>
            <small>STUDENT DEVELOPMENT</small>
          </span>
        </Link>
        <p className="prism-nav-caption">YOUR WORKSPACE</p>
        <nav aria-label="Demo navigation">
          {navigation
            .filter((n) =>
              role === "researcher" || role === "management"
                ? ["overview", "history"].includes(n.id)
                : true,
            )
            .map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={view === id ? "selected" : ""}
                aria-current={view === id ? "page" : undefined}
              >
                <Icon size={19} />
                {label}
                {view === id && <span className="prism-nav-dot" />}
              </button>
            ))}
        </nav>
        <div className="prism-sidebar-note">
          <GraduationCap size={28} />
          <h3>
            Small steps.
            <br />
            Meaningful growth.
          </h3>
          <p>
            A shared space for students and mentors to turn experience into
            progress.
          </p>
          <span>THE OHIO STATE UNIVERSITY</span>
        </div>
      </aside>
      <div className="prism-body">
        <header className="prism-topbar">
          <span>Center for Design and Manufacturing Excellence</span>
          <div className="prism-topbar-controls">
            <label className="prism-topbar-role">
              <span>View as</span>
              <select
                aria-label="View as"
                value={role}
                onChange={(e) => switchRole(e.target.value as Role)}
              >
                <option value="student">CDME Student</option>
                <option value="staff">Student Manager</option>
                <option value="management">Management Admin</option>
                <option value="researcher">Researcher</option>
              </select>
            </label>
            <span className="prism-demo-pill">MEETING DEMO</span>
          </div>
        </header>
        <div
          className="prism-demo-notice"
          role="region"
          aria-label="Demo information"
        >
          <span>
            <strong>Demo workspace</strong> · Sample cohorts across Additive
            Manufacturing, MELD, Cybersecurity, and M4. Changes stay in this
            browser.
          </span>
          <a href="/sign-in">
            OSU sign-in setup <ArrowRight size={13} />
          </a>
        </div>
        <main id="prism-main" className="prism-main">
          {role !== "researcher" && role !== "management" && (
            <div className="prism-context">
              {role === "staff" && (
                <label>
                  Manager account
                  <select
                    aria-label="Manager account"
                    value={managerName}
                    onChange={(e) => {
                      const nextManager = e.target.value;
                      setManagerName(nextManager);
                      const firstMatch = snapshot.data.students.find((s) =>
                        s.mentor
                          .split(" · ")
                          .map((m) => m.trim())
                          .includes(nextManager),
                      );
                      setStudentId(firstMatch?.id ?? "");
                      setNotice("");
                    }}
                  >
                    {availableManagers.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Student profile
                <select
                  aria-label="Student profile"
                  value={student?.id ?? ""}
                  disabled={visibleStudents.length === 0}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    setNotice("");
                  }}
                >
                  {visibleStudents.length ? (
                    visibleStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.division})
                      </option>
                    ))
                  ) : (
                    <option value="">No assigned students</option>
                  )}
                </select>
              </label>
              {view !== "evaluations" && (
                <label>
                  Review month
                  <input
                    aria-label="Review month"
                    type="month"
                    min="2020-01"
                    max="2100-12"
                    value={period}
                    onChange={(e) => {
                      if (/^\d{4}-\d{2}$/.test(e.target.value)) {
                        setPeriod(e.target.value);
                        setNotice("");
                      }
                    }}
                  />
                </label>
              )}
              <span className="prism-save">
                <Check size={14} />
                {snapshot.saved}
              </span>
            </div>
          )}
          {snapshot.warning && (
            <p role="alert" className="prism-warning">
              {snapshot.warning}
            </p>
          )}
          <div role="status" className={notice ? "prism-notice" : ""}>
            {notice}
          </div>
          {role === "management" && view === "overview" && (
            <ManagementOverview
              students={snapshot.data.students}
              onAddAdminNote={(targetStudentId, targetMonth, noteText) => {
                updateStudent(targetStudentId, (s) => {
                  const q = s.quads[targetMonth];
                  if (!q) return s;
                  return {
                    ...s,
                    quads: {
                      ...s.quads,
                      [targetMonth]: {
                        ...q,
                        adminNotes: [
                          ...(q.adminNotes ?? []),
                          {
                            author: "Management Admin",
                            at: new Date().toISOString(),
                            text: noteText,
                          },
                        ],
                      },
                    },
                  };
                });
                setNotice("Admin intervention note saved.");
              }}
            />
          )}
          {role === "researcher" && view === "overview" && (
            <ResearchOverview
              mode="local"
              initial={buildResearchAnalytics(
                snapshot.data.students,
                academicYear(),
                Object.fromEntries(
                  snapshot.data.students.map((s) => [
                    s.id,
                    expectedMonths(academicYear(), currentPeriod()),
                  ]),
                ),
              )}
              onComputeLocal={(yr, team) =>
                buildResearchAnalytics(
                  snapshot.data.students,
                  yr,
                  Object.fromEntries(
                    snapshot.data.students.map((s) => [
                      s.id,
                      expectedMonths(yr, currentPeriod()),
                    ]),
                  ),
                  team,
                )
              }
              onOpenExport={() => navigate("history")}
            />
          )}
          {role === "researcher" && view === "history" && (
            <>
              <div style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  className="button secondary small-button"
                  onClick={() => navigate("overview")}
                >
                  Analytics dashboard
                </button>
              </div>
              <ResearchDemo students={snapshot.data.students} />
            </>
          )}
          {view === "history" && role !== "researcher" && (
            <HistoricalData
              students={
                role === "student" && student
                  ? [student]
                  : visibleStudents
              }
              selectedStudent={role === "student" ? student?.id : undefined}
            />
          )}
          {view === "overview" && role === "student" && student && (
            <StudentOverviewDashboard
              student={student}
              period={period}
              currentQuad={currentQuad}
              navigate={navigate}
            />
          )}
          {view === "overview" && role === "staff" && (
            <ManagerOverviewDashboard
              students={visibleStudents}
              activeStudentId={student?.id ?? ""}
              period={period}
              onSelectStudent={(id, targetView) => {
                setStudentId(id);
                if (targetView) navigate(targetView);
              }}
            />
          )}
          {role === "staff" &&
            !student &&
            ["quads", "goals", "evaluations"].includes(view) && (
              <div className="empty-state">
                <h2>No students assigned yet.</h2>
                <p className="prism-muted-note">
                  {managerName} currently has no assigned mentees. Switch to
                  another manager account or ask an administrator for
                  assignments.
                </p>
              </div>
            )}
          {view === "quads" && (role === "student" || role === "staff") && student && (
            <QuadEditor
              key={`${student.id}-${period}-${role}`}
              student={student}
              period={period}
              role={role}
              notify={setNotice}
            />
          )}
          {view === "goals" && (role === "student" || role === "staff") && student && (
            <Goals
              key={`${student.id}-${role}`}
              student={student}
              notify={setNotice}
              role={role}
            />
          )}
          {view === "evaluations" &&
            (role === "student" || role === "staff") &&
            student && (
              <Evaluations
                key={`${student.id}-${role}`}
                student={student}
                role={role}
                notify={setNotice}
              />
            )}
          <footer className="prism-footer">
            <span>
              CDME PRISM <span>·</span> Reflect. Focus. Grow.
            </span>
            <div>
              {role !== "researcher" && role !== "management" && (
                <button onClick={exportDemo}>
                  <Download size={14} />
                  Export demo data
                </button>
              )}
              <button onClick={() => setResetting(true)}>
                <RotateCcw size={14} />
                Reset demo
              </button>
            </div>
          </footer>
          {resetting && (
            <section
              className="prism-reset"
              aria-label="Reset demo confirmation"
            >
              <div>
                <strong>Restore the sample workspace?</strong>
                <p>
                  This removes quad charts, goals, and evaluations saved in this
                  browser’s demo.
                </p>
              </div>
              <button
                className="button secondary"
                onClick={() => setResetting(false)}
              >
                Cancel
              </button>
              <button
                className="button"
                onClick={() => {
                  resetDemo();
                  setResetting(false);
                  setStudentId("alex");
                  setView("overview");
                  setPeriod(currentPeriod());
                  setNotice("Sample workspace restored.");
                }}
              >
                Restore sample data
              </button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

function Heading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="prism-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </div>
  );
}
type WorkflowProps = {
  student: Student;
  period: string;
  role: Role;
  notify: (message: string) => void;
  updateStudent?: typeof updateStudent;
};
function QuadEditor({ student, period, role, notify }: WorkflowProps) {
  const quad = student.quads[period] ?? blankQuad();
  const [showValidation, setShowValidation] = useState(false);
  const editable = role === "student" && quad.status === "Draft";
  const filledCount = quadFields.filter((f) => Boolean(quad[f.key].trim())).length;
  const quadStep =
    quad.status === "Reviewed"
      ? 3
      : quad.status === "Submitted"
        ? 2
        : filledCount > 0 || quad.project.trim()
          ? 1
          : 0;
  const pastQuads = Object.entries(student.quads)
    .filter(([m]) => m !== period)
    .sort(([a], [b]) => b.localeCompare(a));

  const change = (patch: Partial<typeof quad>) =>
    updateStudent(student.id, (s) => ({
      ...s,
      quads: {
        ...s.quads,
        [period]: { ...quad, ...patch, updatedAt: new Date().toISOString() },
      },
    }));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !quad.project.trim() ||
      quadFields.some((field) => !quad[field.key].trim())
    ) {
      setShowValidation(true);
      notify(
        "Add a project title and a response in all four sections before submitting.",
      );
      return;
    }
    setShowValidation(false);
    change({
      status: "Submitted",
      submittedAt: new Date().toISOString(),
      original: quad.original ?? {
        project: quad.project,
        objectives: quad.objectives,
        accomplishments: quad.accomplishments,
        nextSteps: quad.nextSteps,
        challenges: quad.challenges,
      },
    });
    notify("Quad chart submitted. Switch to Student Manager to review it.");
  }

  const stepper = (
    <WorkflowStepper
      ariaLabel="Monthly Quad Chart progress"
      currentStep={quadStep}
      completedAll={quad.status === "Reviewed"}
      steps={[
        { label: "Select Month", caption: monthLabel(period) },
        {
          label: "Complete 4 Quadrants",
          caption: `${filledCount}/4 sections filled`,
        },
        {
          label: "Submit & Await Feedback",
          caption:
            quad.status === "Reviewed"
              ? "Manager reviewed"
              : quad.status === "Submitted"
                ? "In manager review"
                : "Ready when complete",
        },
      ]}
    />
  );

  if (role === "staff") {
    return (
      <>
        <Heading
          eyebrow="01 / MENTOR REVIEW"
          title={`${student.name}’s quad chart`}
          text={`Review ${monthLabel(period)} responses and add feedback directly beside the summary.`}
        />
        {stepper}
        <div className="prism-staff-quad-layout">
          <section className="prism-panel prism-quad-summary-panel">
            <div className="prism-detail-header">
              <div>
                <span className="eyebrow">PROJECT · {student.division}</span>
                <h2>{quad.project || "Untitled project"}</h2>
                <p className="prism-muted-note">
                  {quad.submittedAt
                    ? `Submitted ${new Date(quad.submittedAt).toLocaleString()}`
                    : quad.status === "Draft"
                      ? "Student draft — not yet submitted"
                      : "Submitted"}
                </p>
              </div>
              <span
                className={`prism-badge ${quad.status === "Reviewed" ? "green" : ""}`}
              >
                {quad.status}
              </span>
            </div>
            <div className="prism-detail-quads">
              {quadFields.map((field, index) => (
                <section
                  className={`prism-detail-quad tint-${index}`}
                  key={field.key}
                >
                  <div className="prism-detail-quad-head">
                    <span>0{index + 1}</span>
                    <h3>{field.title}</h3>
                  </div>
                  <p className="prism-preserve">
                    {quad[field.key] || "The student has not added an update yet."}
                  </p>
                </section>
              ))}
            </div>
            {quad.photos && quad.photos.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <QuadAttachmentsGallery photos={quad.photos} />
              </div>
            )}
          </section>

          <section className="prism-panel prism-feedback prism-staff-feedback">
            <h2>Mentor feedback &amp; comments</h2>
            {(quad.reviews?.length || quad.comments?.length) ? (
              <div className="prism-comment-stack">
                {quad.reviews?.map((r, i) => (
                  <div className="prism-review-card" key={`rev-${i}`}>
                    <div className="prism-review-card-head">
                      <strong>
                        {r.role} review · {r.status}
                      </strong>
                      <span className="prism-muted-note">
                        {r.reviewer} · {new Date(r.at).toLocaleString()}
                      </span>
                    </div>
                    {r.comment && (
                      <p className="prism-preserve prism-review-comment">
                        {r.comment}
                      </p>
                    )}
                  </div>
                ))}
                {quad.comments?.map((c, i) => (
                  <div className="prism-comment-card" key={`com-${i}`}>
                    <div className="prism-comment-meta">
                      <strong>{c.reviewer}</strong>
                      <span>{new Date(c.at).toLocaleString()}</span>
                    </div>
                    <p className="prism-preserve">{c.text}</p>
                  </div>
                ))}
              </div>
            ) : null}
            <label htmlFor="quad-feedback">
              Feedback for {student.name.split(" ")[0]}
            </label>
            <textarea
              id="quad-feedback"
              maxLength={5000}
              value={quad.feedback}
              placeholder="Recognize progress and offer specific support…"
              onChange={(e) => change({ feedback: e.target.value })}
            />
            <div className="prism-actions">
              <p>Feedback appears immediately in the student view.</p>
              <div className="prism-form-buttons">
                <button
                  className="button secondary"
                  disabled={!quad.feedback.trim()}
                  onClick={() => {
                    change({
                      comments: [
                        ...(quad.comments ?? []),
                        {
                          reviewer: `${student.mentor} (Manager)`,
                          at: new Date().toISOString(),
                          text: quad.feedback,
                        },
                      ],
                    });
                    notify("Comment posted. Approval status is unchanged.");
                  }}
                >
                  Post comment
                </button>
                <button
                  className="button"
                  disabled={quad.status !== "Submitted"}
                  onClick={() => {
                    change({
                      status: "Reviewed",
                      reviews: [
                        ...(quad.reviews ?? []),
                        {
                          role: "Manager",
                          reviewer: student.mentor,
                          status: "Approved",
                          at: new Date().toISOString(),
                          comment: quad.feedback,
                        },
                      ],
                    });
                    notify(
                      "Quad chart marked reviewed. Feedback is available to the student.",
                    );
                  }}
                >
                  Mark reviewed <Check size={16} />
                </button>
              </div>
            </div>
          </section>
        </div>
      </>
    );
  }
  return (
    <>
      <Heading
        eyebrow="01 / REFLECT"
        title="Monthly Quad Chart"
        text={`Capture your project highlights and blockers for ${monthLabel(period)}.`}
      />
      {stepper}
      <form onSubmit={submit} noValidate>
        <div className="prism-section-bar">
          <label className="prism-project">
            Project title
            <input
              required
              maxLength={160}
              value={quad.project}
              readOnly={!editable}
              className={
                showValidation && !quad.project.trim() ? "is-missing" : ""
              }
              placeholder="Name your project"
              onChange={(e) => change({ project: e.target.value })}
            />
          </label>
          <div className="prism-pill-group">
            <span className="prism-pill">{filledCount}/4 complete</span>
            <span
              className={`prism-badge ${quad.status === "Reviewed" ? "green" : ""}`}
            >
              {quad.status}
            </span>
          </div>
        </div>
        <div className="prism-quad-grid">
          {quadFields.map((field, index) => {
            const isBlank = !quad[field.key].trim();
            const invalid = showValidation && isBlank;
            return (
              <section
                className={`prism-quad quad-${index} ${invalid ? "is-missing" : ""}`}
                key={field.key}
              >
                <div className="prism-quad-heading">
                  <span>0{index + 1}</span>
                  <label htmlFor={`quad-${field.key}`}>{field.title}</label>
                  {editable && (
                    <span
                      className={`prism-pill ${isBlank ? "amber" : "green"}`}
                      style={{ marginLeft: "auto" }}
                    >
                      {isBlank ? "Required" : "Complete"}
                    </span>
                  )}
                </div>
                <p id={`hint-${field.key}`}>{field.hint}</p>
                <textarea
                  id={`quad-${field.key}`}
                  aria-describedby={`hint-${field.key}`}
                  aria-invalid={invalid || undefined}
                  required
                  maxLength={5000}
                  readOnly={!editable}
                  placeholder="Add your update…"
                  value={quad[field.key]}
                  onChange={(e) => change({ [field.key]: e.target.value })}
                />
              </section>
            );
          })}
        </div>
        <QuadAttachmentsField
          photos={quad.photos ?? []}
          editable={editable}
          onChange={(next) => change({ photos: next })}
        />
        <div className="prism-actions">
          <p>
            {editable
              ? "Drafts save automatically. Submit when all four quadrants are complete."
              : "Submitted charts stay read-only until reopened for editing."}
          </p>
          {editable && (
            <button className="button" type="submit">
              Submit quad chart <ArrowRight size={16} />
            </button>
          )}
          {quad.status !== "Draft" && (
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                change({ status: "Draft" });
                notify(
                  "Quad chart reopened. Update and resubmit it for review.",
                );
              }}
            >
              Reopen for editing
            </button>
          )}
        </div>
      </form>
      <section className="prism-panel prism-feedback">
        <h2>Mentor feedback</h2>
        {quad.reviews?.length ? (
          <div className="prism-pill-group" style={{ marginBottom: 14 }}>
            {quad.reviews.map((r, i) => (
              <span
                key={i}
                className={`prism-badge ${r.status === "Approved" ? "green" : ""}`}
              >
                {r.role}: {r.status} · {r.reviewer}
              </span>
            ))}
          </div>
        ) : null}
        {quad.comments?.length ? (
          <div className="prism-comment-stack">
            {quad.comments.map((c, i) => (
              <div className="prism-comment-card" key={i}>
                <div className="prism-comment-meta">
                  <strong>{c.reviewer}</strong>
                  <span>{new Date(c.at).toLocaleString()}</span>
                </div>
                <p className="prism-preserve">{c.text}</p>
              </div>
            ))}
          </div>
        ) : null}
        {(!quad.comments?.length ||
          (quad.feedback &&
            !quad.comments.some((c) => c.text === quad.feedback))) && (
            <p className="prism-preserve">
              {quad.feedback ||
                "Your mentor’s feedback will appear here after your check-in."}
            </p>
          )}
      </section>

      {pastQuads.length > 0 && (
        <details className="prism-panel prism-past-drawer">
          <summary>
            Past submissions &amp; mentor feedback ({pastQuads.length} months)
          </summary>
          <div className="prism-history-cards">
            {pastQuads.map(([month, q]) => (
              <article className="prism-history-card" key={month}>
                <div className="prism-history-card-top">
                  <strong>
                    {monthLabel(month)} · {q.project || "Quad Chart"}
                  </strong>
                  <span
                    className={`prism-pill ${q.status === "Reviewed" ? "green" : ""}`}
                  >
                    {q.status}
                  </span>
                </div>
                <p className="prism-history-snippet">{q.accomplishments}</p>
                {(q.comments?.length || q.feedback) && (
                  <p className="prism-admin-reply">
                    <strong>Mentor feedback:</strong>{" "}
                    {q.comments?.[0]?.text || q.feedback}
                  </p>
                )}
              </article>
            ))}
          </div>
        </details>
      )}
    </>
  );
}

function goalLifecycleStep(goal: Goal) {
  const approved = Boolean(goal.reviews?.some((r) => r.status === "Approved"));
  if (!approved) return 1;
  if ((goal.progressNotes?.length ?? 0) > 0 || goal.progress > 0) return 3;
  return 2;
}

export function Goals({
  student,
  notify,
  role = "student",
  updateStudent: persist = updateStudent,
}: Pick<WorkflowProps, "student" | "notify" | "role" | "updateStudent">) {
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const empty: Goal = {
    id: "",
    title: "",
    measure: "",
    attainable: "",
    relevant: "",
    due: `${currentPeriod()}-28`,
    progress: 0,
    notes: "",
    academicYear: academicYear(),
    milestones: "",
  };
  const save = (goal: Goal) => {
    const old = student.goals.find((g) => g.id === goal.id) ?? goal;
    goal = {
      ...goal,
      original: old.original ?? {
        title: old.title,
        measure: old.measure,
        attainable: old.attainable,
        relevant: old.relevant,
        due: old.due,
        academicYear: old.academicYear,
        milestones: old.milestones,
      },
    };
    persist(student.id, (s) => ({
      ...s,
      goals: s.goals.some((g) => g.id === goal.id)
        ? s.goals.map((g) => (g.id === goal.id ? goal : g))
        : [...s.goals, goal],
    }));
    setEditing(null);
    notify(
      "Goal saved. Students and staff can update progress during check-ins.",
    );
  };
  const topStep = student.goals.length
    ? Math.max(...student.goals.map(goalLifecycleStep))
    : 0;
  return (
    <>
      <Heading
        eyebrow="02 / FOCUS"
        title="Annual SMART Goals"
        text="Set measurable engineering objectives, lock baselines with your mentor, and log milestone updates."
      />
      <WorkflowStepper
        ariaLabel="SMART Goal lifecycle"
        currentStep={topStep}
        completedAll={student.goals.some((g) => g.progress === 100)}
        steps={[
          { label: "Draft SMART Goal", caption: "Define measurable outcomes" },
          { label: "Manager Review", caption: "Baseline review" },
          { label: "Approved & Active", caption: "Locked baseline" },
          { label: "Ongoing Updates", caption: "Timestamped milestones" },
        ]}
      />
      <div className="prism-section-bar">
        <div>
          <h2>
            Your goals{" "}
            <span className="prism-count">{student.goals.length}</span>
          </h2>
          <p className="muted">
            Shared between {student.name.split(" ")[0]} and {student.mentor}.
          </p>
        </div>
        {role === "student" && (
          <button
            className="button"
            onClick={() => setEditing("new")}
            disabled={editing !== null}
          >
            <Plus size={16} />
            New SMART goal
          </button>
        )}
      </div>
      {editing && (
        <GoalForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? empty : editing}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}
      <div className="prism-goal-list">
        {student.goals.map((goal) => {
          const isApproved = Boolean(
            goal.reviews?.some((r) => r.status === "Approved"),
          );
          return (
            <article className="prism-panel prism-goal" key={goal.id}>
              <div className="prism-section-bar">
                <h3>{goal.title}</h3>
                <div className="prism-pill-group">
                  <span className={`prism-badge ${isApproved ? "green" : ""}`}>
                    {isApproved ? "Baseline Locked" : "Awaiting Approval"}
                  </span>
                  <span
                    className={`prism-badge ${goal.progress === 100 ? "green" : ""}`}
                  >
                    {goal.progress === 100
                      ? "Completed"
                      : goal.progress > 0
                        ? "In progress"
                        : "Not started"}
                  </span>
                </div>
              </div>
              <p>{yearLabel(goal.academicYear)}</p>
              <p>{goal.measure}</p>
              <div className="prism-goal-details">
                <div>
                  <small>ATTAINABLE</small>
                  <p>{goal.attainable}</p>
                </div>
                <div>
                  <small>RELEVANT</small>
                  <p>{goal.relevant}</p>
                </div>
              </div>
              <div className="prism-progress-label">
                <label htmlFor={`progress-${goal.id}`}>
                  Progress · {goal.progress}%
                </label>
                <span>
                  Target:{" "}
                  {new Date(`${goal.due}T12:00:00`).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
              <input
                disabled={role !== "student"}
                className="prism-range"
                id={`progress-${goal.id}`}
                type="range"
                min="0"
                max="100"
                step="5"
                value={goal.progress}
                onChange={(e) =>
                  persist(student.id, (s) => ({
                    ...s,
                    goals: s.goals.map((g) =>
                      g.id === goal.id
                        ? { ...g, progress: Number(e.target.value) }
                        : g,
                    ),
                  }))
                }
              />
              <GoalTimelineChart goal={goal} />
              <ReviewHistory reviews={goal.reviews} />
              {role === "student" && (
                <ProgressNote
                  goal={goal}
                  onSave={(note) =>
                    persist(student.id, (s) => ({
                      ...s,
                      goals: s.goals.map((g) =>
                        g.id === goal.id
                          ? {
                            ...g,
                            original: g.original ?? {
                              title: g.title,
                              measure: g.measure,
                              attainable: g.attainable,
                              relevant: g.relevant,
                              due: g.due,
                              academicYear: g.academicYear,
                              milestones: g.milestones,
                            },
                            progressNotes: [...(g.progressNotes ?? []), note],
                          }
                          : g,
                      ),
                    }))
                  }
                />
              )}
              {role === "staff" && (
                <>
                  <ProgressHistory goal={goal} />
                  <button
                    className="button"
                    disabled={isApproved}
                    onClick={() => {
                      persist(student.id, (s) => ({
                        ...s,
                        goals: s.goals.map((g) =>
                          g.id === goal.id
                            ? {
                              ...g,
                              original: g.original ?? {
                                title: g.title,
                                measure: g.measure,
                                attainable: g.attainable,
                                relevant: g.relevant,
                                due: g.due,
                                academicYear: g.academicYear,
                                milestones: g.milestones,
                              },
                              reviews: [
                                ...(g.reviews ?? []),
                                {
                                  reviewer: s.mentor,
                                  role: "Manager",
                                  status: "Approved",
                                  at: new Date().toISOString(),
                                  comment: "Baseline approved and locked.",
                                },
                              ],
                            }
                            : g,
                        ),
                      }));
                      notify("Goal baseline approved and locked.");
                    }}
                  >
                    <Lock size={15} />
                    {isApproved
                      ? "Baseline approved & locked"
                      : "Approve & Lock Baseline"}
                  </button>
                </>
              )}
              <div className="prism-goal-bottom">
                <span>
                  <Check size={14} />
                  Progress saves automatically
                </span>
                {role === "student" && (
                  <button
                    className="button secondary small-button"
                    disabled={editing !== null}
                    onClick={() => setEditing(goal)}
                  >
                    Edit goal
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {student.goals.length === 0 && (
        <div className="prism-panel">
          <h2>Start with one clear goal.</h2>
          <p>
            Add a priority, define how you will measure it, and choose a target
            date.
          </p>
        </div>
      )}
    </>
  );
}

function GoalForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: Goal;
  onSave: (goal: Goal) => void;
  onCancel: () => void;
}) {
  const [goal, setGoal] = useState(initial);
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      [goal.title, goal.measure, goal.attainable, goal.relevant].some(
        (value) => !value.trim(),
      )
    ) {
      setError("Complete each SMART goal field with a meaningful response.");
      return;
    }
    if (!goal.academicYear && !initial.id) {
      setError("Choose an academic year.");
      return;
    }
    onSave({
      ...goal,
      id: goal.id || crypto.randomUUID(),
      title: goal.title.trim(),
    });
  }
  return (
    <form className="prism-panel prism-goal-form" onSubmit={submit}>
      <h2>{initial.id ? "Edit SMART goal" : "Create a SMART goal"}</h2>
      <YearSelect
        value={goal.academicYear ?? 0}
        onChange={(academicYear) => setGoal({ ...goal, academicYear })}
        unassigned={!!initial.id && initial.academicYear == null}
      />
      <div className="prism-form-grid">
        <label className="prism-field prism-span">
          Specific goal
          <input
            autoFocus
            required
            maxLength={160}
            value={goal.title}
            onChange={(e) => setGoal({ ...goal, title: e.target.value })}
            placeholder="What will you achieve?"
          />
        </label>
        <label className="prism-field prism-span">
          Measurable outcome
          <input
            required
            maxLength={1000}
            value={goal.measure}
            onChange={(e) => setGoal({ ...goal, measure: e.target.value })}
            placeholder="How will you know you have succeeded?"
          />
        </label>
        <label className="prism-field">
          Attainable plan
          <textarea
            required
            maxLength={1000}
            value={goal.attainable}
            onChange={(e) => setGoal({ ...goal, attainable: e.target.value })}
            placeholder="What resources and steps make this achievable?"
          />
        </label>
        <label className="prism-field">
          Relevance
          <textarea
            required
            maxLength={1000}
            value={goal.relevant}
            onChange={(e) => setGoal({ ...goal, relevant: e.target.value })}
            placeholder="Why does this matter for your role or development?"
          />
        </label>
        <label className="prism-field">
          Milestones
          <textarea
            value={goal.milestones ?? ""}
            onChange={(e) => setGoal({ ...goal, milestones: e.target.value })}
            placeholder="One milestone per line"
          />
        </label>
        <label className="prism-field">
          Target date
          <input
            type="date"
            required
            min="2020-01-01"
            max="2100-12-31"
            value={goal.due}
            onChange={(e) => setGoal({ ...goal, due: e.target.value })}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="prism-warning">
          {error}
        </p>
      )}
      <div className="prism-form-buttons">
        <button className="button secondary" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="button" type="submit">
          Save goal
        </button>
      </div>
    </form>
  );
}

function ratingLabel(score: number | null | undefined) {
  if (score == null) return "Not recorded";
  const found = ratingLevels.find((l) => l.value === score);
  return found ? found.label : `${score}`;
}

export function Evaluations({
  student,
  role,
  notify,
  updateStudent: persist = updateStudent,
}: Omit<WorkflowProps, "period"> & { period?: string }) {
  const currentSchoolYear = academicYear();
  const years = yearOptions([
    ...student.evaluations.map(
      (e) => e.academicYear ?? parseSchoolYear(e.schoolYear ?? e.period),
    ),
    ...Object.keys(student.selfAssessments).map(parseSchoolYear),
    ...Object.keys(student.evaluationDrafts).map(parseSchoolYear),
  ]);
  const [selectedYear, setSelectedYear] = useState(currentSchoolYear);
  const [managerDraftOpen, setManagerDraftOpen] = useState(false);

  const isPastYear = selectedYear < currentSchoolYear;
  const yearState = getYearEvaluationState(student, selectedYear);
  const syKey = yearState.storageKey;
  const sySlug = schoolYearKey(selectedYear);
  const published = yearState.publishedEvaluation;
  const selfAssessment = yearState.selfAssessment
    ? {
      ...yearState.selfAssessment,
      ratings: normalizeRatings(yearState.selfAssessment.ratings, null),
    }
    : null;
  const rawDraft = yearState.draft ?? blankEvaluation();
  const draft = {
    ...rawDraft,
    ratings: normalizeRatings(rawDraft.ratings, 3).map((v) => v ?? 3),
  };
  const yearQuads = Object.entries(student.quads)
    .filter(([m]) => parseSchoolYear(m) === selectedYear)
    .sort(([a], [b]) => b.localeCompare(a));
  const latestQuad = yearQuads[0]?.[1];

  const [outlookDraft, setOutlookDraft] = useState({
    timeSlot: "Thu 2:00 PM – 2:30 PM EST",
    locationOrLink: `https://teams.microsoft.com/l/meetup-join/cdme-${student.id}`,
  });
  const [showOutlookCard, setShowOutlookCard] = useState(false);

  const evalStep =
    published?.calibration?.managerSigned &&
      published.calibration.studentSigned
      ? 4
      : published?.outlookMeeting
        ? 3
        : published
          ? 2
          : selfAssessment?.submittedAt
            ? 1
            : 0;

  function startEvaluation() {
    if (isPastYear || published || selfAssessment) return;
    persist(student.id, (s) => ({
      ...s,
      selfAssessments: {
        ...s.selfAssessments,
        [sySlug]: {
          ...blankSelfAssessment(),
          schoolYear: sySlug,
        },
      },
    }));
    notify(`Started ${yearLabel(selectedYear)} evaluation draft.`);
  }

  function submitSelfAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPastYear || published || selfAssessment?.submittedAt) {
      notify(
        `An evaluation for ${yearLabel(selectedYear)} has already been submitted.`,
      );
      return;
    }
    if (!selfAssessment || selfAssessment.ratings.some((r) => r === null)) {
      notify("Rate all 7 competencies before submitting.");
      return;
    }
    persist(student.id, (s) => ({
      ...s,
      selfAssessments: {
        ...s.selfAssessments,
        [syKey]: {
          ...selfAssessment,
          schoolYear: sySlug,
          submittedAt: new Date().toISOString(),
        },
      },
    }));
    notify(
      `Self-assessment submitted for ${yearLabel(selectedYear)}. Your manager can now complete their review.`,
    );
  }

  const updateDraft = (patch: Partial<typeof draft>) => {
    if (isPastYear || published) return;
    persist(student.id, (s) => ({
      ...s,
      evaluationDrafts: {
        ...s.evaluationDrafts,
        [syKey]: {
          ...draft,
          ...patch,
          schoolYear: sySlug,
        },
      },
    }));
  };

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPastYear || published) {
      notify(
        `Only one performance evaluation is allowed per school year (${yearLabel(selectedYear)}).`,
      );
      return;
    }
    const submittedAt = selfAssessment?.submittedAt;
    if (
      !submittedAt ||
      !selfAssessment ||
      selfAssessment.ratings.some((rating) => rating === null)
    ) {
      notify(
        "The student needs to submit their self-assessment before this review can be published.",
      );
      return;
    }
    if (
      [draft.strengths, draft.improvement, draft.nextSteps].some(
        (value) => !value.trim(),
      )
    ) {
      notify(
        "Add strengths, areas for improvement, and next steps before publishing.",
      );
      return;
    }
    persist(student.id, (s) => {
      const nextDrafts = { ...s.evaluationDrafts };
      delete nextDrafts[syKey];
      return {
        ...s,
        evaluations: [
          {
            ...draft,
            selfAssessment: {
              ratings: selfAssessment.ratings.filter(
                (rating): rating is number => rating !== null,
              ),
              submittedAt,
              comments: selfAssessment.comments,
            },
            id: crypto.randomUUID(),
            period: yearState.periodFallback,
            academicYear: selectedYear,
            schoolYear: sySlug,
            publishedAt: new Date().toISOString(),
            reviewer: s.mentor,
            accomplishments:
              latestQuad?.accomplishments ||
              `Completed ${yearLabel(selectedYear)} project milestones.`,
            goals: s.goals
              .filter((g) => g.academicYear === selectedYear)
              .map((g) => ({ title: g.title, progress: g.progress })),
          },
          ...s.evaluations,
        ],
        evaluationDrafts: nextDrafts,
      };
    });
    setShowOutlookCard(true);
    notify(
      `Evaluation published for ${yearLabel(selectedYear)}. Generate the Outlook 1-on-1 invite below.`,
    );
  }

  function scheduleOutlook(evalId: string) {
    if (isPastYear) return;
    persist(student.id, (s) => ({
      ...s,
      evaluations: s.evaluations.map((e) =>
        e.id === evalId
          ? {
            ...e,
            outlookMeeting: {
              scheduledAt: new Date().toISOString(),
              timeSlot: outlookDraft.timeSlot,
              locationOrLink: outlookDraft.locationOrLink,
              organizer: s.mentor,
              status: "Scheduled",
            },
          }
          : e,
      ),
    }));
    setShowOutlookCard(false);
    notify("Outlook 1-on-1 invite generated and tracked.");
  }

  function updateCalibration(
    evalId: string,
    patch: Partial<NonNullable<Student["evaluations"][number]["calibration"]>>,
  ) {
    if (isPastYear) return;
    persist(student.id, (s) => ({
      ...s,
      evaluations: s.evaluations.map((e) => {
        if (e.id !== evalId) return e;
        const prev = e.calibration ?? {
          managerSigned: false,
          studentSigned: false,
          continueNextSemester: true,
          continuationNotes: "",
        };
        return {
          ...e,
          calibration: {
            ...prev,
            ...patch,
          },
        };
      }),
    }));
  }

  const otherEvaluations = student.evaluations.filter(
    (e) =>
      (e.academicYear ?? parseSchoolYear(e.schoolYear ?? e.period)) !==
      selectedYear,
  );

  return (
    <>
      <Heading
        eyebrow="03 / GROW"
        title="Annual Performance Evaluation"
        text="Completed once per school year: rate 7 core competencies, meet via Outlook 1-on-1, and co-sign final calibration."
      />
      <div className="prism-eval-year-bar">
        <YearSelect
          value={selectedYear}
          onChange={(yr) => {
            setSelectedYear(yr);
            setManagerDraftOpen(false);
            setShowOutlookCard(false);
          }}
          years={years}
        />
        <span
          className={`prism-pill ${published
            ? "green"
            : isPastYear
              ? ""
              : selfAssessment?.submittedAt
                ? "blue"
                : selfAssessment
                  ? "amber"
                  : ""
            }`}
        >
          {yearLabel(selectedYear)} ·{" "}
          {published
            ? "Completed (Read-Only)"
            : isPastYear
              ? "Past Year (Read-Only)"
              : selfAssessment?.submittedAt
                ? "Submitted · Awaiting Manager"
                : selfAssessment
                  ? "Draft in Progress"
                  : "Not Started"}
        </span>
      </div>

      <WorkflowStepper
        ariaLabel="Annual Evaluation 4-stage progress"
        currentStep={evalStep}
        completedAll={evalStep === 4}
        steps={[
          { label: "Student Self-Eval", caption: yearLabel(selectedYear) },
          { label: "Manager Review", caption: "Parallel evaluation" },
          { label: "Outlook 1-on-1 Invite", caption: "Meeting scheduled" },
          { label: "Final Calibration & Co-Sign", caption: "Dual sign-off" },
        ]}
      />

      {/* STATE 1: Completed evaluation for selected school year -> strict read-only summary */}
      {published ? (
        <>
          <article className="prism-panel prism-published">
            <div className="prism-section-bar">
              <div>
                <span className="eyebrow">
                  {yearLabel(selectedYear)} · ANNUAL EVALUATION SUMMARY
                </span>
                <h2>
                  {student.name} — {yearLabel(selectedYear)} Evaluation
                </h2>
                <p className="muted">
                  Reviewed by {published.reviewer} · Published{" "}
                  {new Date(published.publishedAt).toLocaleDateString("en-US")}
                </p>
              </div>
              <div className="prism-pill-group">
                <span className="prism-badge green">
                  Completed ·{" "}
                  {(
                    published.ratings.reduce((sum, r) => sum + r, 0) /
                    published.ratings.length
                  ).toFixed(1)}{" "}
                  / 4
                </span>
                {published.calibration?.managerSigned &&
                  published.calibration?.studentSigned && (
                    <span className="prism-pill green">
                      <CheckCircle2 size={12} /> Calibrated &amp; Co-Signed
                    </span>
                  )}
              </div>
            </div>
            <p className="prism-readonly-banner">
              <Lock size={14} aria-hidden="true" />
              This {yearLabel(selectedYear)} evaluation is finalized and
              read-only. Only one evaluation can be submitted per school year.
            </p>
            <ScoreComparison
              studentRatings={published.selfAssessment?.ratings}
              managerRatings={published.ratings}
            />
            <div className="prism-published-feedback">
              <div>
                <h4>Strengths</h4>
                <p>{published.strengths}</p>
              </div>
              <div>
                <h4>Areas for improvement</h4>
                <p>{published.improvement}</p>
              </div>
              <div>
                <h4>Recommended next steps</h4>
                <p>{published.nextSteps}</p>
              </div>
            </div>

            {published.outlookMeeting && (
              <div className="prism-calibration-box">
                <div className="prism-calibration-head">
                  <div>
                    <span className="eyebrow">1-ON-1 &amp; CO-SIGN</span>
                    <h4>
                      <Video size={14} /> Outlook 1-on-1 ·{" "}
                      {published.outlookMeeting.timeSlot}
                    </h4>
                    <p className="prism-muted-note">
                      {published.outlookMeeting.locationOrLink}
                    </p>
                  </div>
                  <div className="prism-pill-group">
                    <span
                      className={`prism-pill ${published.calibration?.managerSigned ? "green" : "amber"}`}
                    >
                      Manager:{" "}
                      {published.calibration?.managerSigned
                        ? "Signed"
                        : "Pending"}
                    </span>
                    <span
                      className={`prism-pill ${published.calibration?.studentSigned ? "green" : "amber"}`}
                    >
                      Student:{" "}
                      {published.calibration?.studentSigned
                        ? "Co-Signed"
                        : "Pending"}
                    </span>
                  </div>
                </div>
                <div className="prism-calibration-controls">
                  <label className="prism-checkbox-label">
                    <input
                      type="checkbox"
                      disabled={isPastYear || role !== "staff"}
                      checked={
                        published.calibration?.continueNextSemester ?? true
                      }
                      onChange={(e) =>
                        updateCalibration(published.id, {
                          continueNextSemester: e.target.checked,
                        })
                      }
                    />
                    Continue next semester
                  </label>
                  {!isPastYear &&
                    role === "staff" &&
                    !published.calibration?.managerSigned && (
                      <button
                        type="button"
                        className="button secondary small-button"
                        onClick={() => {
                          updateCalibration(published.id, {
                            managerSigned: true,
                            managerSignedAt: new Date().toISOString(),
                            calibratedAt: new Date().toISOString(),
                          });
                          notify("Manager calibration signed.");
                        }}
                      >
                        Sign Calibration (Manager)
                      </button>
                    )}
                  {!isPastYear &&
                    role === "student" &&
                    !published.calibration?.studentSigned && (
                      <button
                        type="button"
                        className="button secondary small-button"
                        onClick={() => {
                          updateCalibration(published.id, {
                            studentSigned: true,
                            studentSignedAt: new Date().toISOString(),
                          });
                          notify("Evaluation co-signed by student.");
                        }}
                      >
                        Co-Sign Evaluation (Student)
                      </button>
                    )}
                </div>
              </div>
            )}

            <details>
              <summary>Project and goal context at publication</summary>
              <p className="prism-preserve">{published.accomplishments}</p>
              <ul>
                {published.goals.map((goal, index) => (
                  <li key={index}>
                    {goal.title} — {goal.progress}% complete
                  </li>
                ))}
              </ul>
            </details>
          </article>

          {!isPastYear &&
            role === "staff" &&
            (showOutlookCard || !published.outlookMeeting) && (
              <section
                className="prism-panel prism-outlook-card"
                aria-label="Automated Outlook Meeting Invite"
              >
                <div className="prism-review-card-head">
                  <div>
                    <span className="eyebrow">
                      STAGE 3 · OUTLOOK 1-ON-1 INVITE
                    </span>
                    <h2>Generate Automated Outlook Meeting Invite</h2>
                  </div>
                  <span className="prism-pill amber">Ready to schedule</span>
                </div>
                <p className="prism-muted-note">
                  Pre-populated for <strong>{student.name}</strong> (
                  {student.division}) and <strong>{student.mentor}</strong>.
                </p>
                <div className="prism-form-grid">
                  <label className="prism-field">
                    Suggested time slot
                    <input
                      value={outlookDraft.timeSlot}
                      onChange={(e) =>
                        setOutlookDraft({
                          ...outlookDraft,
                          timeSlot: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="prism-field">
                    Teams meeting link
                    <input
                      value={outlookDraft.locationOrLink}
                      onChange={(e) =>
                        setOutlookDraft({
                          ...outlookDraft,
                          locationOrLink: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <div className="prism-form-buttons">
                  <button
                    type="button"
                    className="button"
                    onClick={() => scheduleOutlook(published.id)}
                  >
                    <CalendarPlus size={16} /> Generate Outlook Meeting Invite
                  </button>
                </div>
              </section>
            )}
        </>
      ) : isPastYear ? (
        /* STATE 2: Past school year with no evaluation recorded */
        <div className="prism-empty">
          <ClipboardCheck size={30} />
          <h2>No evaluation recorded for {yearLabel(selectedYear)}</h2>
          <p>
            Past school years are read-only. Select {yearLabel(currentSchoolYear)}{" "}
            above to work on this year’s evaluation.
          </p>
        </div>
      ) : role === "staff" ? (
        /* STATE 3/4 (Manager): Active school year before publication */
        !selfAssessment && !yearState.draft && !managerDraftOpen ? (
          <div className="prism-empty">
            <ClipboardCheck size={30} />
            <h2>
              {student.name.split(" ")[0]} has not started{" "}
              {yearLabel(selectedYear)}
            </h2>
            <p>
              Once {student.name.split(" ")[0]} starts and submits their
              self-evaluation for {yearLabel(selectedYear)}, you can publish your
              parallel evaluation.
            </p>
            <button
              type="button"
              className="button secondary"
              style={{ marginTop: 14 }}
              onClick={() => setManagerDraftOpen(true)}
            >
              Prepare manager draft notes
            </button>
          </div>
        ) : (
          <div className="prism-eval-grid">
            <form className="prism-panel" onSubmit={publish}>
              <div className="prism-section-bar">
                <h2>
                  Evaluate {student.name.split(" ")[0]} ·{" "}
                  {yearLabel(selectedYear)}
                </h2>
                <span className="prism-badge">
                  {selfAssessment?.submittedAt
                    ? "Student Self-Eval Ready"
                    : "Awaiting Student Self-Eval"}
                </span>
              </div>
              <p className="muted">
                Annual cadence · Reviewer: {student.mentor}
              </p>
              <div className="prism-criteria-list">
                {coreCompetencies.map((comp, index) => (
                  <div className="prism-side-by-side-criterion" key={comp.name}>
                    <div className="prism-self-score-banner">
                      <span className="small muted">Student Self-Rating:</span>
                      <span className="prism-pill">
                        {selfAssessment?.submittedAt
                          ? ratingLabel(selfAssessment.ratings[index])
                          : "Pending"}
                      </span>
                    </div>
                    <SingleCriterionRating
                      name={comp.name}
                      description={comp.description}
                      value={draft.ratings[index]}
                      onChange={(val) =>
                        updateDraft({
                          ratings: draft.ratings.map((rating, i) =>
                            i === index ? val : rating,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
              <label className="prism-field">
                Strengths
                <textarea
                  required
                  maxLength={3000}
                  value={draft.strengths}
                  onChange={(e) => updateDraft({ strengths: e.target.value })}
                  placeholder="What is going well? Cite a concrete example."
                />
              </label>
              <label className="prism-field">
                Areas for improvement
                <textarea
                  required
                  maxLength={3000}
                  value={draft.improvement}
                  onChange={(e) => updateDraft({ improvement: e.target.value })}
                  placeholder="Where would support or practice help?"
                />
              </label>
              <label className="prism-field">
                Recommended next steps
                <textarea
                  required
                  maxLength={3000}
                  value={draft.nextSteps}
                  onChange={(e) => updateDraft({ nextSteps: e.target.value })}
                  placeholder="Agree on actions that inform the next SMART goal."
                />
              </label>
              <div className="prism-actions">
                <p>
                  Publish your ratings to generate the Outlook 1-on-1 meeting
                  invite for {yearLabel(selectedYear)}.
                </p>
                <button
                  className="button"
                  type="submit"
                  disabled={!selfAssessment?.submittedAt}
                >
                  Publish evaluation <ArrowRight size={16} />
                </button>
              </div>
            </form>
            <aside className="prism-panel prism-evidence">
              <p className="eyebrow">
                {yearLabel(selectedYear)} CONTEXT
              </p>
              <h2>Work behind the feedback</h2>
              <h3>Recent accomplishments</h3>
              <p className="prism-preserve">
                {latestQuad?.accomplishments ||
                  "No quad chart accomplishments recorded for this school year yet."}
              </p>
              <h3>School-year goals</h3>
              {student.goals
                .filter((g) => g.academicYear === selectedYear)
                .map((goal) => (
                  <div className="prism-evidence-goal" key={goal.id}>
                    <strong>{goal.title}</strong>
                    <progress
                      aria-label={`${goal.title} progress`}
                      value={goal.progress}
                      max={100}
                    />
                    <span>{goal.progress}% complete</span>
                  </div>
                ))}
              {!student.goals.some((g) => g.academicYear === selectedYear) && (
                <p>No goals recorded for {yearLabel(selectedYear)}.</p>
              )}
            </aside>
          </div>
        )
      ) : !selfAssessment ? (
        /* STATE 3 (Student): No evaluation started for active school year */
        <div className="prism-empty">
          <ClipboardCheck size={30} />
          <h2>No evaluation started for {yearLabel(selectedYear)}</h2>
          <p>
            Performance evaluations occur once per school year. Start your{" "}
            {yearLabel(selectedYear)} self-evaluation to rate the 7 core
            competencies and prepare for your 1-on-1 with {student.mentor}.
          </p>
          <button
            type="button"
            className="button"
            style={{ marginTop: 16 }}
            onClick={startEvaluation}
          >
            Start {yearLabel(selectedYear)} Evaluation <ArrowRight size={16} />
          </button>
        </div>
      ) : selfAssessment.submittedAt ? (
        /* STATE 4b (Student): Self-eval submitted, locked while awaiting manager */
        <section className="prism-panel">
          <div className="prism-section-bar">
            <div>
              <span className="eyebrow">{yearLabel(selectedYear)}</span>
              <h2>Your {yearLabel(selectedYear)} Self-Evaluation</h2>
            </div>
            <span className="prism-pill blue">
              Submitted · Awaiting Manager Review
            </span>
          </div>
          <p className="prism-readonly-banner">
            <Lock size={14} aria-hidden="true" />
            Submitted on{" "}
            {new Date(selfAssessment.submittedAt).toLocaleDateString("en-US")}.
            Your manager ({student.mentor}) will publish their review and
            schedule your Outlook 1-on-1.
          </p>
          <div className="prism-criteria-list">
            {coreCompetencies.map((comp, index) => (
              <div className="prism-criterion-card" key={comp.name}>
                <div className="prism-criterion-head">
                  <span className="prism-criterion-title">{comp.name}</span>
                  <CompetencyInfoButton
                    name={comp.name}
                    description={comp.description}
                  />
                  <span className="prism-pill" style={{ marginLeft: "auto" }}>
                    {ratingLabel(selfAssessment.ratings[index])}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {selfAssessment.comments && (
            <div className="prism-detail-extra">
              <h3>Student comments</h3>
              <p className="prism-preserve">{selfAssessment.comments}</p>
            </div>
          )}
        </section>
      ) : (
        /* STATE 4a (Student): Draft in progress */
        <form className="prism-panel" onSubmit={submitSelfAssessment}>
          <div className="prism-section-bar">
            <h2>
              Your {yearLabel(selectedYear)} self-evaluation (7 Core Criteria)
            </h2>
            <span className="prism-badge">Draft</span>
          </div>
          <p className="muted">
            {yearLabel(selectedYear)} · Click ⓘ next to any competency for CDME
            criteria guidance. Drafts save automatically.
          </p>
          <div className="prism-criteria-list">
            {coreCompetencies.map((comp, index) => (
              <SingleCriterionRating
                key={comp.name}
                name={comp.name}
                description={comp.description}
                value={selfAssessment.ratings[index]}
                onChange={(val) =>
                  persist(student.id, (s) => ({
                    ...s,
                    selfAssessments: {
                      ...s.selfAssessments,
                      [syKey]: {
                        ratings: normalizeRatings(
                          s.selfAssessments[syKey]?.ratings,
                          null,
                        ).map((rating, i) => (i === index ? val : rating)),
                        submittedAt: null,
                        schoolYear: sySlug,
                        comments: selfAssessment.comments,
                      },
                    },
                  }))
                }
              />
            ))}
          </div>
          <label className="prism-field">
            Student comments
            <textarea
              maxLength={3000}
              value={selfAssessment.comments ?? ""}
              onChange={(e) =>
                persist(student.id, (s) => ({
                  ...s,
                  selfAssessments: {
                    ...s.selfAssessments,
                    [syKey]: {
                      ...selfAssessment,
                      schoolYear: sySlug,
                      comments: e.target.value,
                      submittedAt: null,
                    },
                  },
                }))
              }
            />
          </label>
          <div className="prism-actions">
            <p>
              Select one level for all 7 competencies to submit for{" "}
              {yearLabel(selectedYear)}.
            </p>
            <button
              className="button"
              type="submit"
              disabled={selfAssessment.ratings.some((rating) => rating === null)}
            >
              Submit self-assessment <ArrowRight size={16} />
            </button>
          </div>
        </form>
      )}

      {/* Historical School Years Quick View */}
      {otherEvaluations.length > 0 && (
        <section className="prism-eval-history">
          <h2>
            Previous school years{" "}
            <span className="prism-count">{otherEvaluations.length}</span>
          </h2>
          <p className="muted">
            Select a prior school year to view its completed read-only evaluation.
          </p>
          <div className="prism-history-cards">
            {otherEvaluations.map((ev) => {
              const evYear =
                ev.academicYear ?? parseSchoolYear(ev.schoolYear ?? ev.period);
              const avg = (
                ev.ratings.reduce((sum, r) => sum + r, 0) / ev.ratings.length
              ).toFixed(1);
              return (
                <div className="prism-history-card" key={ev.id}>
                  <div className="prism-history-card-top">
                    <div>
                      <strong>{yearLabel(evYear)} Evaluation</strong>
                      <p className="prism-muted-note">
                        Reviewed by {ev.reviewer} · Avg {avg} / 4
                      </p>
                    </div>
                    <button
                      type="button"
                      className="button secondary small-button"
                      onClick={() => setSelectedYear(evYear)}
                    >
                      View {yearLabel(evYear)} <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

function ScoreComparison({
  studentRatings,
  managerRatings,
}: {
  studentRatings?: (number | null)[];
  managerRatings: number[];
}) {
  const rows =
    managerRatings.length >= criteria.length
      ? coreCompetencies
      : coreCompetencies.slice(0, managerRatings.length);
  return (
    <table className="prism-score-comparison">
      <caption>Student and manager competency alignment (1–4 scale)</caption>
      <thead>
        <tr>
          <th scope="col">Competency</th>
          <th scope="col">Student</th>
          <th scope="col">Manager</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((comp, index) => (
          <tr key={comp.name}>
            <th scope="row">
              <span className="prism-table-comp">
                {comp.name}
                <CompetencyInfoButton
                  name={comp.name}
                  description={comp.description}
                />
              </span>
            </th>
            <td>{ratingLabel(studentRatings?.[index])}</td>
            <td>{ratingLabel(managerRatings[index])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
