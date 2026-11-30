"use client";
import { Check } from "lucide-react";
import { sevenCriteria, type Goal } from "./data";

export type StepItem = {
  label: string;
  caption?: string;
};

export function WorkflowStepper({
  steps,
  currentStep,
  completedAll = false,
  ariaLabel = "Workflow progress",
}: {
  steps: StepItem[];
  currentStep: number;
  completedAll?: boolean;
  ariaLabel?: string;
}) {
  return (
    <nav className="prism-stepper" aria-label={ariaLabel}>
      <ol className="prism-stepper-list">
        {steps.map((step, index) => {
          const isDone = completedAll || index < currentStep;
          const isCurrent = !completedAll && index === currentStep;
          return (
            <li
              key={step.label}
              className={`prism-step ${isDone ? "done" : ""} ${isCurrent ? "current" : ""}`}
              aria-current={isCurrent ? "step" : undefined}
            >
              <div className="prism-step-node">
                <span className="prism-step-circle">
                  {isDone ? <Check size={14} strokeWidth={2.5} /> : index + 1}
                </span>
                {index < steps.length - 1 && (
                  <span className="prism-step-line" aria-hidden="true" />
                )}
              </div>
              <div className="prism-step-copy">
                <strong>{step.label}</strong>
                {step.caption && <small>{step.caption}</small>}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function CompetenceSnapshotChart({
  scores,
  title = "7 Core Competencies Snapshot",
}: {
  scores: number[];
  title?: string;
}) {
  const normalized = sevenCriteria.map((label, i) => ({
    label,
    score: Math.min(4, Math.max(1, scores[i] ?? 3)),
  }));
  const cx = 105;
  const cy = 95;
  const maxR = 62;
  const n = normalized.length;
  const pointAt = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
    const r = (Math.max(0.4, Math.min(4, value)) / 4) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)] as const;
  };
  const polyPoints = normalized
    .map((item, idx) => pointAt(idx, item.score).join(","))
    .join(" ");

  return (
    <div className="prism-competence-wrap" aria-label={title}>
      <svg
        viewBox="0 0 210 190"
        className="prism-radar"
        role="img"
        aria-label={title}
      >
        {[1, 2, 3, 4].map((ring) => {
          const pts = normalized
            .map((_, idx) => pointAt(idx, ring).join(","))
            .join(" ");
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="#e3e8ee"
              strokeWidth="1"
            />
          );
        })}
        {normalized.map((item, idx) => {
          const [x2, y2] = pointAt(idx, 4);
          const [lx, ly] = pointAt(idx, 4.75);
          return (
            <g key={item.label}>
              <line
                x1={cx}
                y1={cy}
                x2={x2}
                y2={y2}
                stroke="#e7ecf1"
                strokeWidth="1"
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="8"
                fontWeight="600"
                fill="#525e68"
              >
                {item.label.split(/[\s-]/)[0]}
              </text>
            </g>
          );
        })}
        <polygon
          points={polyPoints}
          fill="rgba(187, 0, 0, 0.16)"
          stroke="#bb0000"
          strokeWidth="2"
        />
        {normalized.map((item, idx) => {
          const [px, py] = pointAt(idx, item.score);
          return (
            <circle
              key={item.label}
              cx={px}
              cy={py}
              r="3"
              fill="#bb0000"
            />
          );
        })}
      </svg>
      <div className="prism-competence-bars">
        {normalized.map((item) => (
          <div className="prism-comp-row" key={item.label}>
            <div className="prism-comp-label">
              <span>{item.label}</span>
              <b>{item.score.toFixed(1)}/4</b>
            </div>
            <div className="prism-track">
              <div
                className="prism-fill red"
                style={{ width: `${(item.score / 4) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GoalTimelineChart({ goal }: { goal: Goal }) {
  const notes = goal.progressNotes ?? [];
  const points = [
    { label: "Baseline", detail: "Goal drafted", pct: 0 },
    ...notes.map((n, i) => ({
      label: new Date(n.at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      detail: `Check-in update #${i + 1}`,
      pct: Math.min(
        goal.progress,
        Math.round(((i + 1) / Math.max(1, notes.length)) * goal.progress),
      ),
    })),
    {
      label: `Target (${goal.due})`,
      detail: `${goal.progress}% complete`,
      pct: goal.progress,
    },
  ];
  return (
    <div className="prism-goal-timeline" aria-label="Goal progress timeline">
      <div className="prism-goal-timeline-head">
        <span className="eyebrow">PROGRESS TIMELINE</span>
        <span className="prism-pill green">{goal.progress}% current</span>
      </div>
      <div className="prism-timeline-track">
        {points.map((pt, idx) => (
          <div className="prism-timeline-node" key={`${pt.label}-${idx}`}>
            <span className="prism-timeline-dot" />
            <div>
              <strong>{pt.label}</strong>
              <small>{pt.detail}</small>
            </div>
            <b>{pt.pct}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}
