"use client";
import { useEffect, useRef, useState } from "react";
import type { Student } from "@/components/demo/data";
import { currentPeriod } from "@/components/demo/data";
import { Goals, Evaluations } from "@/components/demo/prism-demo";
import { save } from "@/modules/development/actions";

export function DevelopmentWorkflows({
  initial,
  initialVersion,
  role,
  feature,
}: {
  initial: Student;
  initialVersion: number;
  role: "student" | "staff";
  feature: "goals" | "evaluations";
}) {
  const [student, setStudent] = useState(initial);
  const [period, setPeriod] = useState(currentPeriod);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("All changes saved");
  const latest = useRef(initial),
    version = useRef(initialVersion),
    revision = useRef(0),
    savedRevision = useRef(0),
    busy = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    failed = useRef(false);
  async function flush() {
    if (
      busy.current ||
      failed.current ||
      savedRevision.current === revision.current
    )
      return;
    busy.current = true;
    const currentRevision = revision.current;
    const payload = latest.current;
    setStatus("Saving…");
    try {
      const result = await save(payload.id, version.current, {
        goals: payload.goals,
        selfAssessments: payload.selfAssessments,
        evaluationDrafts: payload.evaluationDrafts,
        evaluations: payload.evaluations,
      });
      if (!result.ok) {
        failed.current = true;
        setError(result.error);
        setStatus("Unsaved changes");
        return;
      }
      version.current = result.data.version;
      savedRevision.current = currentRevision;
      // Reconcile server timestamps/immutable fields before subsequent edits.
      if (currentRevision === revision.current) {
        latest.current = { ...payload, ...result.data.data };
        setStudent(latest.current);
      } else {
        const current = latest.current;
        latest.current = {
          ...current,
          goals: current.goals.map((g) => {
            const saved = result.data.data.goals.find((s) => s.id === g.id);
            return saved
              ? {
                  ...g,
                  original: saved.original,
                  reviews: saved.reviews,
                  progressNotes: g.progressNotes?.map(
                    (n) => saved.progressNotes?.find((p) => p.id === n.id) ?? n,
                  ),
                }
              : g;
          }),
          evaluations: current.evaluations.map(
            (e) => result.data.data.evaluations.find((s) => s.id === e.id) ?? e,
          ),
        };
        setStudent(latest.current);
      }
      setStatus("All changes saved");
    } catch {
      failed.current = true;
      setError(
        "Saving failed. Your changes remain in this tab. Retry before leaving.",
      );
      setStatus("Unsaved changes");
    } finally {
      busy.current = false;
      if (!failed.current && revision.current !== savedRevision.current)
        void flush();
    }
  }
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (revision.current !== savedRevision.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const preventNavigation = (event: MouseEvent) => {
      if (
        (event.target as HTMLElement).closest("a[href]") &&
        revision.current !== savedRevision.current
      ) {
        event.preventDefault();
        setError("Wait for changes to save before leaving this page.");
        void flushRef.current();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", preventNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", preventNavigation, true);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const updateStudent = (
    _id: string,
    update: (student: Student) => Student,
  ) => {
    latest.current = update(latest.current);
    setStudent(latest.current);
    revision.current++;
    setStatus("Unsaved changes");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), 600);
  };
  return (
    <div className="prism-connected">
      <p role="status">{status}</p>
      {notice && <p>{notice}</p>}
      {error && (
        <div role="alert" className="prism-warning">
          {error}
          <button
            className="button secondary"
            onClick={() => {
              failed.current = false;
              setError("");
              void flushRef.current();
            }}
          >
            Retry save
          </button>
        </div>
      )}
      {feature === "goals" ? (
        <Goals
          student={student}
          role={role}
          notify={setNotice}
          updateStudent={updateStudent}
        />
      ) : (
        <>
          <label className="prism-field">
            Review month
            <input
              type="month"
              value={period}
              onChange={(e) => {
                if (e.target.value) setPeriod(e.target.value);
              }}
            />
          </label>
          <Evaluations
            student={student}
            period={period}
            role={role}
            notify={setNotice}
            updateStudent={updateStudent}
          />
        </>
      )}
    </div>
  );
}
