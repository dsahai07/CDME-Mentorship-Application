"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  Download,
  GraduationCap,
  LayoutDashboard,
  PanelsTopLeft,
  Plus,
  RotateCcw,
  Target,
} from "lucide-react";
import {
  blankEvaluation,
  blankQuad,
  blankSelfAssessment,
  criteria,
  currentPeriod,
  monthLabel,
  quadFields,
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
import { academicYear, yearLabel } from "@/lib/academic-year";
import {
  HistoricalData,
  ManagementOverview,
  ResearchDemo,
  YearSelect,
  ReviewHistory,
  ProgressHistory,
} from "./history";
import { ProgressNote } from "./progress-note";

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
  const student =
    snapshot.data.students.find((s) => s.id === studentId) ??
    snapshot.data.students[0];
  const currentQuad = student.quads[period] ?? blankQuad();
  const navigate = (next: View) => {
    setView(next);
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
              role === "researcher"
                ? n.id === "history"
                : role === "management"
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
          <span className="prism-demo-pill">MEETING DEMO</span>
        </header>
        <div
          className="prism-demo-notice"
          role="region"
          aria-label="Demo information"
        >
          <span>
            <strong>Demo workspace</strong> · Fictional profiles. Changes stay
            in this browser. Role switching previews the experience.
          </span>
          <a href="/sign-in">
            OSU sign-in setup <ArrowRight size={13} />
          </a>
        </div>
        <main id="prism-main" className="prism-main">
          <div className="prism-context">
            <label>
              View as
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as Role);
                  if (e.target.value === "researcher") setView("history");
                  else if (
                    e.target.value === "management" ||
                    role === "researcher" ||
                    role === "management"
                  )
                    setView("overview");
                  setNotice("");
                }}
              >
                <option value="student">Student</option>
                <option value="staff">Student Manager (Staff / mentor)</option>
                <option value="management">Management Admin</option>
                <option value="researcher">Researcher</option>
              </select>
            </label>
            {role !== "researcher" && role !== "management" && (
              <>
                <label>
                  Student profile
                  <select
                    value={student.id}
                    onChange={(e) => {
                      setStudentId(e.target.value);
                      setNotice("");
                    }}
                  >
                    {snapshot.data.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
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
              </>
            )}
            <span className="prism-save">
              <Check size={14} />
              {snapshot.saved}
            </span>
          </div>
          {snapshot.warning && (
            <p role="alert" className="prism-warning">
              {snapshot.warning}
            </p>
          )}
          <div role="status" className={notice ? "prism-notice" : ""}>
            {notice}
          </div>
          {role === "management" && view === "overview" && (
            <ManagementOverview students={snapshot.data.students} />
          )}
          {role === "researcher" && (
            <ResearchDemo students={snapshot.data.students} />
          )}
          {view === "history" && role !== "researcher" && (
            <HistoricalData
              students={role === "student" ? [student] : snapshot.data.students}
              selectedStudent={role === "student" ? student.id : undefined}
            />
          )}
          {view === "overview" &&
            role !== "researcher" &&
            role !== "management" && (
              <>
                <div className="prism-heading">
                  <div>
                    <p className="eyebrow">A CLEARER PATH FORWARD</p>
                    <h1>
                      {role === "student"
                        ? `Welcome back, ${student.name.split(" ")[0]}.`
                        : `${student.name.split(" ")[0]}'s development at a glance.`}
                    </h1>
                    <p>Reflect on the work. Set a direction. Keep growing.</p>
                  </div>
                  <span className="prism-month">{monthLabel(period)}</span>
                </div>
                <section className="prism-hero">
                  <div>
                    <span className="prism-hero-kicker">
                      YOUR NEXT CHECK-IN STARTS HERE
                    </span>
                    <h2>
                      Make your progress
                      <br />
                      part of the conversation.
                    </h2>
                    <p>
                      Capture project highlights, connect them to your goals,
                      and get feedback that helps you take the next step.
                    </p>
                    <button
                      className="button"
                      onClick={() => navigate("quads")}
                    >
                      Open quad chart <ArrowRight size={16} />
                    </button>
                  </div>
                  <div className="prism-hero-art" aria-hidden="true">
                    <div>
                      <PanelsTopLeft />
                      <span>REFLECT</span>
                    </div>
                    <div>
                      <Target />
                      <span>FOCUS</span>
                    </div>
                    <div>
                      <ClipboardCheck />
                      <span>GROW</span>
                    </div>
                    <div className="prism-art-word">
                      A little
                      <br />
                      better,
                      <br />
                      <b>together.</b>
                    </div>
                  </div>
                </section>
                <section
                  className="prism-feature-grid"
                  aria-label="Core workflows"
                >
                  <button
                    className="prism-feature"
                    onClick={() => navigate("quads")}
                  >
                    <span className="prism-feature-icon blue">
                      <PanelsTopLeft />
                    </span>
                    <span className="prism-feature-number">01</span>
                    <h2>Quad charts</h2>
                    <p>
                      One page. Four perspectives.
                      <br />
                      Keep your project moving forward.
                    </p>
                    <span className="prism-feature-bottom">
                      <span className="prism-badge">{currentQuad.status}</span>
                      <ArrowRight size={18} />
                    </span>
                  </button>
                  <button
                    className="prism-feature"
                    onClick={() => navigate("goals")}
                  >
                    <span className="prism-feature-icon amber">
                      <Target />
                    </span>
                    <span className="prism-feature-number">02</span>
                    <h2>Goal setting</h2>
                    <p>
                      Turn your priorities into SMART goals
                      <br />
                      with measurable outcomes.
                    </p>
                    <span className="prism-feature-bottom">
                      <span>
                        {student.goals.filter((g) => g.progress === 100).length}{" "}
                        of {student.goals.length} goals complete
                      </span>
                      <ArrowRight size={18} />
                    </span>
                  </button>
                  <button
                    className="prism-feature"
                    onClick={() => navigate("evaluations")}
                  >
                    <span className="prism-feature-icon green">
                      <ClipboardCheck />
                    </span>
                    <span className="prism-feature-number">03</span>
                    <h2>Performance evaluations</h2>
                    <p>
                      Score your progress before your meeting.
                      <br />
                      Compare with your manager.
                    </p>
                    <span className="prism-feature-bottom">
                      <span>
                        {student.evaluations.length} published{" "}
                        {student.evaluations.length === 1
                          ? "evaluation"
                          : "evaluations"}
                      </span>
                      <ArrowRight size={18} />
                    </span>
                  </button>
                </section>
                <section className="prism-profile-card">
                  <span className="prism-avatar">
                    {student.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <div>
                    <h3>{student.name}</h3>
                    <p>
                      {student.title} · {student.division}
                    </p>
                  </div>
                  <div className="prism-mentor">
                    <small>YOUR MENTOR</small>
                    <strong>{student.mentor}</strong>
                  </div>
                </section>
              </>
            )}
          {view === "quads" && (role === "student" || role === "staff") && (
            <QuadEditor
              key={`${student.id}-${period}-${role}`}
              student={student}
              period={period}
              role={role}
              notify={setNotice}
            />
          )}
          {view === "goals" && (role === "student" || role === "staff") && (
            <Goals
              key={`${student.id}-${role}`}
              student={student}
              notify={setNotice}
              role={role}
            />
          )}
          {view === "evaluations" &&
            (role === "student" || role === "staff") && (
              <Evaluations
                key={`${student.id}-${period}-${role}`}
                student={student}
                period={period}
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
  const editable = role === "student" && quad.status === "Draft";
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
      notify(
        "Add a project title and a response in all four sections before submitting.",
      );
      return;
    }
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
    notify("Quad chart submitted. Switch to Staff / mentor to review it.");
  }
  if (role === "staff") {
    return (
      <>
        <Heading
          eyebrow="01 / MENTOR REVIEW"
          title={`${student.name}’s quad chart summary`}
          text={`A quick, scannable snapshot for ${monthLabel(period)} alongside your feedback.`}
        />
        <div className="prism-staff-quad-layout">
          <section className="prism-panel prism-quad-summary-panel">
            <div className="prism-detail-header">
              <div>
                <span className="eyebrow">PROJECT</span>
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
          </section>

          <section className="prism-panel prism-feedback prism-staff-feedback">
            <h2>Mentor feedback &amp; comments</h2>
            {(quad.reviews?.length || quad.comments?.length) ? (
              <div className="prism-comment-stack">
                {quad.reviews?.map((r, i) => (
                  <div className="prism-review-card" key={`rev-${i}`}>
                    <div className="prism-review-card-head">
                      <strong>{r.role} review · {r.status}</strong>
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
              <p>Feedback is visible in the student view.</p>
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
        title="Your work, in perspective."
        text={`A four-section project snapshot for ${monthLabel(period)}.`}
      />
      <form onSubmit={submit}>
        <div className="prism-section-bar">
          <label className="prism-project">
            Project title
            <input
              required
              maxLength={160}
              value={quad.project}
              readOnly={!editable}
              placeholder="Name your project"
              onChange={(e) => change({ project: e.target.value })}
            />
          </label>
          <span
            className={`prism-badge ${quad.status === "Reviewed" ? "green" : ""}`}
          >
            {quad.status}
          </span>
        </div>
        <div className="prism-quad-grid">
          {quadFields.map((field, index) => (
            <section className={`prism-quad quad-${index}`} key={field.key}>
              <div className="prism-quad-heading">
                <span>0{index + 1}</span>
                <label htmlFor={`quad-${field.key}`}>{field.title}</label>
              </div>
              <p id={`hint-${field.key}`}>{field.hint}</p>
              <textarea
                id={`quad-${field.key}`}
                aria-describedby={`hint-${field.key}`}
                required
                maxLength={5000}
                readOnly={!editable}
                placeholder="Add your update…"
                value={quad[field.key]}
                onChange={(e) => change({ [field.key]: e.target.value })}
              />
            </section>
          ))}
        </div>
        <div className="prism-actions">
          <p>
            {editable
              ? "Your draft saves as you type. Submit when it is ready for your mentor."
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
    </>
  );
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
  return (
    <>
      <Heading
        eyebrow="02 / FOCUS"
        title="Give your growth a direction."
        text="Set SMART goals: specific, measurable, attainable, relevant, and time-bound."
      />
      <div className="prism-section-bar">
        <div>
          <h2>
            Your goals{" "}
            <span className="prism-count">{student.goals.length}</span>
          </h2>
          <p className="muted">
            Shared between {student.name.split(" ")[0]} and {student.mentor}.
            Goals carry across review months.
          </p>
        </div>
        <button
          className="button"
          onClick={() => setEditing("new")}
          disabled={editing !== null || role !== "student"}
        >
          <Plus size={16} />
          New SMART goal
        </button>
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
        {student.goals.map((goal) => (
          <article className="prism-panel prism-goal" key={goal.id}>
            <div className="prism-section-bar">
              <h3>{goal.title}</h3>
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
                  className="button secondary"
                  onClick={() =>
                    persist(student.id, (s) => ({
                      ...s,
                      goals: s.goals.map((g) =>
                        g.id === goal.id
                          ? {
                              ...g,
                              reviews: [
                                ...(g.reviews ?? []),
                                {
                                  reviewer: s.mentor,
                                  role: "Manager",
                                  status: "Approved",
                                  at: new Date().toISOString(),
                                  comment: "",
                                },
                              ],
                            }
                          : g,
                      ),
                    }))
                  }
                >
                  Approve goal
                </button>
              </>
            )}
            <div className="prism-goal-bottom">
              <span>
                <Check size={14} />
                Progress saves automatically
              </span>
              <button
                className="button secondary small-button"
                disabled={editing !== null}
                onClick={() => setEditing(goal)}
              >
                Edit goal
              </button>
            </div>
          </article>
        ))}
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

export function Evaluations({
  student,
  period,
  role,
  notify,
  updateStudent: persist = updateStudent,
}: WorkflowProps) {
  const draft = student.evaluationDrafts[period] ?? blankEvaluation();
  const selfAssessment =
    student.selfAssessments[period] ?? blankSelfAssessment();
  const quad = student.quads[period];
  function submitSelfAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selfAssessment.ratings.some((rating) => rating === null)) {
      notify("Choose a score for every criterion before submitting.");
      return;
    }
    persist(student.id, (s) => ({
      ...s,
      selfAssessments: {
        ...s.selfAssessments,
        [period]: { ...selfAssessment, submittedAt: new Date().toISOString() },
      },
    }));
    notify(
      "Self-assessment submitted. Compare your scores with your manager at your meeting.",
    );
  }
  const updateDraft = (patch: Partial<typeof draft>) =>
    persist(student.id, (s) => ({
      ...s,
      evaluationDrafts: {
        ...s.evaluationDrafts,
        [period]: {
          ...(s.evaluationDrafts[period] ?? blankEvaluation()),
          ...patch,
        },
      },
    }));
  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedAt = selfAssessment.submittedAt;
    if (
      !submittedAt ||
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
    persist(student.id, (s) => ({
      ...s,
      evaluations: [
        {
          ...draft,
          selfAssessment: {
            ratings: selfAssessment.ratings.filter((rating) => rating !== null),
            submittedAt,
            comments: selfAssessment.comments,
          },
          id: crypto.randomUUID(),
          period,
          academicYear: academicYear(period),
          publishedAt: new Date().toISOString(),
          reviewer: s.mentor,
          accomplishments:
            quad?.accomplishments ||
            "No accomplishments recorded for this month.",
          goals: s.goals.map((g) => ({ title: g.title, progress: g.progress })),
        },
        ...s.evaluations,
      ],
      evaluationDrafts: { ...s.evaluationDrafts, [period]: blankEvaluation() },
    }));
    notify(
      "Evaluation published. Switch to Student to see the feedback and next steps.",
    );
  }
  return (
    <>
      <Heading
        eyebrow="03 / GROW"
        title="Feedback that moves you forward."
        text="Complete your self-assessment before your meeting, then compare scores with your manager and agree on next steps."
      />
      {role === "staff" ? (
        <div className="prism-eval-grid">
          <form className="prism-panel" onSubmit={publish}>
            <div className="prism-section-bar">
              <h2>Evaluate {student.name.split(" ")[0]}</h2>
              <span className="prism-badge">Staff draft</span>
            </div>
            <p className="muted">
              {monthLabel(period)} · Reviewer: {student.mentor}
            </p>
            {selfAssessment.submittedAt ? (
              <>
                <h3>Compare scores together</h3>
                <p className="muted">
                  Use the student’s submitted scores and your manager scores to
                  discuss each criterion during the meeting.
                </p>
                <ScoreComparison
                  studentRatings={selfAssessment.ratings}
                  managerRatings={draft.ratings}
                />
              </>
            ) : (
              <p className="prism-student-tip">
                Waiting for the student’s self-assessment for{" "}
                {monthLabel(period)}. You can prepare your scores and feedback
                now.
              </p>
            )}
            <h3>Manager scores</h3>
            <p className="prism-rubric">
              1 Needs support · 2 Developing · 3 Meets expectations · 4 Exceeds
              expectations · 5 Exceptional
            </p>
            <div className="prism-ratings">
              {criteria.map((criterion, index) => (
                <label key={criterion}>
                  {criterion}
                  <select
                    value={draft.ratings[index]}
                    onChange={(e) =>
                      updateDraft({
                        ratings: draft.ratings.map((rating, i) =>
                          i === index ? Number(e.target.value) : rating,
                        ),
                      })
                    }
                  >
                    {[
                      "Needs support",
                      "Developing",
                      "Meets expectations",
                      "Exceeds expectations",
                      "Exceptional",
                    ].map((label, i) => (
                      <option value={i + 1} key={label}>
                        {i + 1} — {label}
                      </option>
                    ))}
                  </select>
                </label>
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
                placeholder="Agree on actions that can inform the next SMART goal."
              />
            </label>
            <div className="prism-actions">
              <p>
                Compare scores at your meeting, then publish the review. Drafts
                save automatically.
              </p>
              <button
                className="button"
                type="submit"
                disabled={!selfAssessment.submittedAt}
              >
                Publish evaluation <ArrowRight size={16} />
              </button>
            </div>
          </form>
          <aside className="prism-panel prism-evidence">
            <p className="eyebrow">CHECK-IN CONTEXT</p>
            <h2>The work behind the feedback</h2>
            <h3>Project accomplishments</h3>
            <p className="prism-preserve">
              {quad?.accomplishments ||
                "No accomplishments recorded for this month. Add a quad chart to give this review context."}
            </p>
            <h3>Goal progress</h3>
            {student.goals.map((goal) => (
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
            {!student.goals.length && <p>No goals yet.</p>}
            <small>
              Publishing preserves this context with the evaluation.
            </small>
          </aside>
        </div>
      ) : (
        <form className="prism-panel" onSubmit={submitSelfAssessment}>
          <div className="prism-section-bar">
            <h2>Your self-assessment</h2>
            <span className="prism-badge">
              {selfAssessment.submittedAt
                ? "Ready for meeting"
                : "Student draft"}
            </span>
          </div>
          <p className="muted">
            {monthLabel(period)} · Score each criterion before you meet with{" "}
            {student.mentor}.
          </p>
          <p className="prism-rubric">
            1 Needs support · 2 Developing · 3 Meets expectations · 4 Exceeds
            expectations · 5 Exceptional
          </p>
          <div className="prism-ratings">
            {criteria.map((criterion, index) => (
              <label key={criterion}>
                {criterion}
                <select
                  required
                  value={selfAssessment.ratings[index] ?? ""}
                  onChange={(event) =>
                    persist(student.id, (s) => ({
                      ...s,
                      selfAssessments: {
                        ...s.selfAssessments,
                        [period]: {
                          ratings: (
                            s.selfAssessments[period] ?? blankSelfAssessment()
                          ).ratings.map((rating, i) =>
                            i === index
                              ? event.target.value
                                ? Number(event.target.value)
                                : null
                              : rating,
                          ),
                          submittedAt: null,
                          comments: selfAssessment.comments,
                        },
                      },
                    }))
                  }
                >
                  <option value="">Choose a score</option>
                  {[
                    "Needs support",
                    "Developing",
                    "Meets expectations",
                    "Exceeds expectations",
                    "Exceptional",
                  ].map((label, i) => (
                    <option value={i + 1} key={label}>
                      {i + 1} — {label}
                    </option>
                  ))}
                </select>
              </label>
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
                    [period]: {
                      ...selfAssessment,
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
              {selfAssessment.submittedAt
                ? "Your scores are ready to compare in the manager view. If you change a score, submit again before your meeting."
                : "Drafts save automatically. Submit all four scores to share them with your manager."}
            </p>
            <button
              className="button"
              type="submit"
              disabled={
                !!selfAssessment.submittedAt ||
                selfAssessment.ratings.some((rating) => rating === null)
              }
            >
              Submit self-assessment <ArrowRight size={16} />
            </button>
          </div>
        </form>
      )}
      <section className="prism-eval-history">
        <h2>
          Published evaluations{" "}
          <span className="prism-count">{student.evaluations.length}</span>
        </h2>
        <p className="muted">Your feedback history across all review months.</p>
        {student.evaluations.length === 0 && (
          <div className="prism-empty">
            <ClipboardCheck size={30} />
            <h3>Your next chapter starts with a conversation.</h3>
            <p>
              No evaluations published yet. Submit your self-assessment, then
              compare scores with your manager at your meeting.
            </p>
          </div>
        )}
        {student.evaluations.map((evaluation) => (
          <article className="prism-panel prism-published" key={evaluation.id}>
            <div className="prism-section-bar">
              <div>
                <h3>{monthLabel(evaluation.period)} evaluation</h3>
                <p className="muted">
                  {evaluation.reviewer} ·{" "}
                  {new Date(evaluation.publishedAt).toLocaleDateString("en-US")}
                </p>
              </div>
              <span className="prism-badge green">
                Published · Manager{" "}
                {(
                  evaluation.ratings.reduce((sum, rating) => sum + rating, 0) /
                  criteria.length
                ).toFixed(1)}{" "}
                / 5
              </span>
            </div>
            <ScoreComparison
              studentRatings={evaluation.selfAssessment?.ratings}
              managerRatings={evaluation.ratings}
            />
            <div className="prism-published-feedback">
              <div>
                <h4>Strengths</h4>
                <p>{evaluation.strengths}</p>
              </div>
              <div>
                <h4>Areas for improvement</h4>
                <p>{evaluation.improvement}</p>
              </div>
              <div>
                <h4>Recommended next steps</h4>
                <p>{evaluation.nextSteps}</p>
              </div>
            </div>
            <details>
              <summary>Project and goal context at publication</summary>
              <p className="prism-preserve">{evaluation.accomplishments}</p>
              <ul>
                {evaluation.goals.map((goal, index) => (
                  <li key={index}>
                    {goal.title} — {goal.progress}% complete
                  </li>
                ))}
              </ul>
            </details>
          </article>
        ))}
      </section>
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
  return (
    <table className="prism-score-comparison">
      <caption>Student and manager scores · out of 5</caption>
      <thead>
        <tr>
          <th scope="col">Criterion</th>
          <th scope="col">Student</th>
          <th scope="col">Manager</th>
        </tr>
      </thead>
      <tbody>
        {criteria.map((criterion, index) => (
          <tr key={criterion}>
            <th scope="row">{criterion}</th>
            <td>{studentRatings?.[index] ?? "Not recorded"}</td>
            <td>{managerRatings[index]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
