"use client";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MonthSelect } from "./MonthSelect";
import { QuadBox } from "./QuadBox";
import { fields, type Answers } from "@/lib/fields";
import { LEARNED_REQUIRED } from "@/lib/config";
import { monthLabel } from "@/lib/months";
const blank: Answers = {
  workedOn: "",
  needHelpWith: "",
  planningNext: "",
  learned: "",
};
const MemoQuadBox = memo(QuadBox);
export function StudentForm({
  month,
  months,
  initial,
  studentId,
}: {
  month: string;
  months: string[];
  initial: Answers | null;
  studentId: string;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>(initial || blank);
  const [saveState, setSaveState] = useState("All changes saved");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const latest = useRef(answers);
  const saved = useRef(JSON.stringify(initial || blank));
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const dialog = useRef<HTMLDialogElement>(null);
  const storageKey = `cdme-draft:${studentId}:${month}`;
  useEffect(() => {
    try {
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (fields.every((f) => typeof parsed[f.key] === "string")) {
          latest.current = parsed;
          setAnswers(parsed);
          setSaveState("Recovered unsaved changes");
        }
      }
    } catch {}
    setReady(true);
  }, [storageKey]);
  const persist = useCallback(
    (data: Answers, intent = "draft") => {
      const work = queue.current
        .catch(() => {})
        .then(async () => {
          // Check again when this request reaches the front of the queue.
          // A prior autosave may already have persisted the same snapshot.
          if (intent === "draft" && JSON.stringify(data) === saved.current)
            return;
          const response = await fetch("/api/submissions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...data, month, intent }),
            signal: AbortSignal.timeout(15000),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error);
          saved.current = JSON.stringify(data);
          if (JSON.stringify(latest.current) === saved.current) {
            try {
              localStorage.removeItem(storageKey);
            } catch {}
            setSaveState("All changes saved");
            setError("");
          }
          return result;
        });
      queue.current = work;
      return work;
    },
    [month, storageKey],
  );
  useEffect(() => {
    if (!ready || busy || JSON.stringify(answers) === saved.current) return;
    setSaveState("Saving…");
    const timer = setTimeout(() => {
      setSaveState("Saving…");
      void persist(answers).catch((e) => {
        setSaveState("Save failed · retry or keep editing");
        setError(e.message);
      });
    }, 900);
    return () => clearTimeout(timer); // Queue serializes saves so older requests cannot overwrite newer answers.
  }, [answers, ready, busy, persist]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (JSON.stringify(latest.current) !== saved.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const change = useCallback(
    (key: keyof Answers, value: string) => {
      if (latest.current[key] === value) return;
      const next = { ...latest.current, [key]: value };
      latest.current = next;
      setAnswers(next);
      setError("");
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        setError(
          "Browser recovery storage is unavailable. Keep this page open until changes are saved.",
        );
      }
    },
    [storageKey],
  );
  const switchMonth = useCallback(async (value: string) => {
    setBusy(true);
    try {
      if (JSON.stringify(latest.current) !== saved.current)
        await persist(latest.current);
      router.push(`/student?month=${value}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }, [persist, router]);
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    setSaveState("Submitting… Your answers are safe while we confirm.");
    dialog.current?.close();
    try {
      const result = await persist(latest.current, "submit");
      dialog.current?.close();
      router.push(`/submissions/${result.id}`);
    } catch (e) {
      setError((e as Error).message);
      setSaveState("Submission failed. Your draft is still editable.");
      dialog.current?.close();
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-intro">
        <div>
          <span className="eyebrow">YOUR MONTHLY REFLECTION</span>
          <h2 className="mt-2">
            A moment to look back. A plan to move forward.
          </h2>
          <p className="muted">
            Share your progress and start a conversation with your manager.
          </p>
        </div>
        <MonthSelect
          months={months}
          value={month}
          disabled={busy || !ready}
          onChange={switchMonth}
        />
      </div>
      <form
        id="quad-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !ready) return;
          const { submitSchema } = await import("@/lib/validation");
          const result = submitSchema.safeParse({ ...latest.current, month });
          if (!result.success) {
            setError(result.error.issues[0].message);
            return;
          }
          dialog.current?.showModal();
        }}
      >
        <fieldset disabled={busy || !ready} className="quad-grid">
          {fields.map((field, index) => (
            <MemoQuadBox
              key={field.key}
              index={index}
              value={answers[field.key]}
              onChange={change}
            />
          ))}
        </fieldset>
        <div className="form-footer">
          <div>
            <p role="status" className="small muted">
              {saveState}
            </p>
            <p className="small muted">
              {LEARNED_REQUIRED
                ? "All four answers are required."
                : "The first three answers are required. Learning is optional."}
            </p>
          </div>
          <button className="button" disabled={busy || !ready} type="submit">
            Submit quad chart <span aria-hidden>→</span>
          </button>
        </div>
      </form>
      {error && (
        <div role="alert" className="error mt-4">
          {error}
          <button
            className="underline ml-3"
            onClick={() => {
              setError("");
              void persist(latest.current).catch((e) => setError(e.message));
            }}
          >
            Retry save
          </button>
        </div>
      )}
      <dialog
        ref={dialog}
        className="modal"
        aria-labelledby="submit-dialog-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="submit-dialog-title">Submit {monthLabel(month)}?</h2>
        <p>
          Your manager will be able to review your chart. To make changes
          afterward, ask them to reopen it.
        </p>
        <div className="actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Keep editing
          </button>
          <button className="button" disabled={busy} onClick={submit}>
            {busy ? "Submitting…" : "Confirm submission"}
          </button>
        </div>
      </dialog>
    </>
  );
}
