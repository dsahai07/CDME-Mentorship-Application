"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MonthSelect } from "./MonthSelect";
import { QuadBox } from "./QuadBox";
import { fields, submitSchema, type Answers } from "@/lib/validation";
import { LEARNED_REQUIRED } from "@/lib/config";
import { monthLabel } from "@/lib/months";
const blank: Answers = {
  workedOn: "",
  needHelpWith: "",
  planningNext: "",
  learned: "",
};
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
  const persist = (data: Answers, intent = "draft") => {
    const work = queue.current
      .catch(() => {})
      .then(async () => {
        const response = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...data, month, intent }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        saved.current = JSON.stringify(data);
        if (JSON.stringify(latest.current) === saved.current) {
          try {
            localStorage.removeItem(storageKey);
          } catch {}
          setSaveState("All changes saved");
        }
        return result;
      });
    queue.current = work;
    return work;
  };
  useEffect(() => {
    if (!ready || busy || JSON.stringify(answers) === saved.current) return;
    setSaveState("Unsaved changes");
    const timer = setTimeout(() => {
      setSaveState("Saving…");
      void persist(answers).catch((e) => {
        setSaveState("Save failed · retry or keep editing");
        setError(e.message);
      });
    }, 700);
    return () => clearTimeout(timer); // Queue serializes saves so older requests cannot overwrite newer answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, ready, busy]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (JSON.stringify(latest.current) !== saved.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  function change(key: keyof Answers, value: string) {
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
  }
  async function switchMonth(value: string) {
    setBusy(true);
    try {
      if (JSON.stringify(latest.current) !== saved.current)
        await persist(latest.current);
      router.push(`/student?month=${value}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const result = await persist(latest.current, "submit");
      dialog.current?.close();
      router.push(`/submissions/${result.id}`);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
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
        onSubmit={(e) => {
          e.preventDefault();
          if (busy || !ready) return;
          const result = submitSchema.safeParse({ ...answers, month });
          if (!result.success) {
            setError(result.error.issues[0].message);
            return;
          }
          dialog.current?.showModal();
        }}
      >
        <fieldset disabled={busy || !ready} className="quad-grid">
          {fields.map((field, index) => (
            <QuadBox
              key={field.key}
              index={index}
              value={answers[field.key]}
              onChange={(value) => change(field.key, value)}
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
