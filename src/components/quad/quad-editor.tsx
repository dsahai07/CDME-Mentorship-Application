"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, Cloud, Send, Pencil, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { saveReflection } from "@/modules/reflections/actions";
import type { PhotoAttachment } from "@/lib/photos";
import { QuadAttachmentsField } from "./quad-attachments";
import { QuadChart, type QuadPrompt, type QuadAnswer } from "./quad-chart";
export function QuadEditor({
  reflectionId,
  initialVersion,
  prompts,
  initialAnswers,
  initialAttachments = [],
  initialStatus,
  editable,
}: {
  reflectionId: string;
  initialVersion: number;
  prompts: QuadPrompt[];
  initialAnswers: QuadAnswer[];
  initialAttachments?: PhotoAttachment[];
  initialStatus: string;
  editable: boolean;
}) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [attachments, setAttachments] = useState<PhotoAttachment[]>(initialAttachments);
  const [status, setStatus] = useState(initialStatus);
  const [editing, setEditing] = useState(initialStatus === "DRAFT" && editable);
  const [saveState, setSaveState] = useState("Saved");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const latest = useRef(initialAnswers),
    saved = useRef(initialAnswers),
    latestAttachments = useRef(initialAttachments),
    savedAttachments = useRef(initialAttachments),
    version = useRef(initialVersion),
    queue = useRef<Promise<unknown>>(Promise.resolve()),
    mounted = useRef(true),
    submitting = useRef(false);
  const dirty = () =>
    latest.current.some(
      (a) =>
        saved.current.find((s) => s.promptId === a.promptId)?.body !== a.body,
    ) ||
    JSON.stringify(latestAttachments.current) !==
      JSON.stringify(savedAttachments.current);
  useEffect(() => {
    mounted.current = true;
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      mounted.current = false;
      window.removeEventListener("beforeunload", warn);
    };
  }, []);
  const persist = useCallback(
    (submit = false) => {
      const task = queue.current
        .catch(() => {})
        .then(async () => {
          const snapshot = latest.current.map((a) => ({ ...a }));
          const attachmentsSnapshot = latestAttachments.current.map((a) => ({
            ...a,
          }));
          const changed = snapshot.filter(
            (a) =>
              saved.current.find((s) => s.promptId === a.promptId)?.body !==
              a.body,
          );
          const attachmentsChanged =
            JSON.stringify(attachmentsSnapshot) !==
            JSON.stringify(savedAttachments.current);
          if (!changed.length && !attachmentsChanged && !submit) return true;
          if (mounted.current) setSaveState("Saving…");
          try {
            const result = await saveReflection(
              {
                reflectionId,
                version: version.current,
                answers: changed.map(({ promptId, body }) => ({
                  promptId,
                  body,
                })),
                ...(attachmentsChanged
                  ? { attachments: attachmentsSnapshot }
                  : {}),
              },
              submit,
            );
            if (!result.ok) throw new Error(result.error);
            version.current = result.data.version;
            saved.current = snapshot;
            savedAttachments.current = attachmentsSnapshot;
            if (mounted.current) {
              setSaveState(
                latest.current.some(
                  (a) =>
                    snapshot.find((s) => s.promptId === a.promptId)?.body !==
                    a.body,
                ) ||
                  JSON.stringify(latestAttachments.current) !==
                    JSON.stringify(attachmentsSnapshot)
                  ? "Unsaved changes"
                  : "Saved",
              );
              setError("");
              if (submit) {
                setStatus("SUBMITTED");
                setEditing(false);
                toast.success(
                  "Reflection submitted. Your mentor has been notified.",
                );
              }
            }
            return true;
          } catch (e) {
            if (mounted.current) {
              const message =
                e instanceof Error ? e.message : "Unable to save. Try again.";
              setError(message);
              setSaveState("Not saved");
              toast.error(message);
            }
            return false;
          }
        });
      queue.current = task;
      return task;
    },
    [reflectionId],
  );
  useEffect(() => {
    const navigate = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !anchor ||
        anchor.target ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.button !== 0 ||
        !dirty() ||
        !editing
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      startTransition(async () => {
        if (await persist()) window.location.assign(anchor.href);
      });
    };
    document.addEventListener("click", navigate, true);
    const changePeriod = (event: Event) => {
      if (!dirty() || !editing) return;
      event.preventDefault();
      const href = (event as CustomEvent<{ href: string }>).detail.href;
      startTransition(async () => { if (await persist()) window.location.assign(href); });
    };
    window.addEventListener("cdme:navigate", changePeriod);
    return () => { document.removeEventListener("click", navigate, true); window.removeEventListener("cdme:navigate", changePeriod); };
  }, [editing, persist]);
  useEffect(() => {
    if (!editing || submitting.current || !dirty()) return;
    const timer = setTimeout(
      () =>
        startTransition(() => {
          void persist();
        }),
      800,
    );
    return () => clearTimeout(timer);
  }, [answers, attachments, editing, persist]);
  const change = (promptId: string, body: string) => {
    const next = latest.current.some((a) => a.promptId === promptId)
      ? latest.current.map((a) =>
          a.promptId === promptId ? { ...a, body } : a,
        )
      : [...latest.current, { promptId, body }];
    latest.current = next;
    setAnswers(next);
    setSaveState("Unsaved changes");
  };
  const changeAttachments = (next: PhotoAttachment[]) => {
    latestAttachments.current = next;
    setAttachments(next);
    setSaveState("Unsaved changes");
  };
  return (
    <>
      {!editing && (
        <div className="notice reflection-banner">
          <span>
            <Check size={18} />
            {status === "SUBMITTED"
              ? "Your reflection is submitted."
              : "This reflection is read-only."}{" "}
            <span className="muted">
              {editable
                ? "You can edit until it is reviewed or the period closes."
                : "Your responses are kept here for you to revisit."}
            </span>
          </span>
          {editable && (
            <button
              className="button secondary small-button"
              onClick={() => setEditing(true)}
            >
              <Pencil size={15} />
              Edit reflection
            </button>
          )}
        </div>
      )}
      <QuadChart
        prompts={prompts}
        answers={answers}
        mode={editing ? "edit" : "readonly"}
        onChange={change}
        disabled={isSubmitting}
      />
      <QuadAttachmentsField
        photos={attachments}
        editable={editing}
        disabled={isSubmitting}
        onChange={changeAttachments}
      />
      {editing ? (
        <footer className="editor-footer">
          <div className="save-state" role="status">
            <Cloud size={18} />
            <span>
              {saveState}
              <small>Your progress saves automatically</small>
            </span>
          </div>
          <div className="actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                startTransition(() => {
                  void persist();
                })
              }
            >
              Save draft
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => {
                submitting.current = true;
                setIsSubmitting(true);
                startTransition(async () => {
                  await persist(true);
                  submitting.current = false;
                  setIsSubmitting(false);
                });
              }}
            >
              <Send size={16} />
              Submit reflection
            </button>
          </div>
        </footer>
      ) : (
        <div className="readonly-note">
          <LockKeyhole size={14} />
          {editable
            ? "Submitted and shared with your mentor"
            : "Read-only reflection"}
        </div>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
