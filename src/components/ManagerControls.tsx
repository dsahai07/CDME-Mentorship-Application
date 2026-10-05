"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
export function ManagerControls({
  id,
  status,
}: {
  id: string;
  status: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function act(action: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/submissions/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, body }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      if (action === "comment") setBody("");
      setMessage(
        action === "comment"
          ? "Feedback added."
          : action === "review"
            ? "Marked as reviewed."
            : "Reopened for editing.",
      );
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-6">
      {status !== "DRAFT" ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act("comment");
            }}
          >
            <label htmlFor="feedback">Add feedback</label>
            <textarea
              id="feedback"
              disabled={busy || !ready}
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              maxLength={10000}
              placeholder="Recognize progress, offer guidance, or plan your next conversation…"
            />
            <button className="button mt-3" disabled={busy || !ready}>
              Post feedback
            </button>
          </form>
          <div className="actions">
            {status === "SUBMITTED" && (
              <button
                className="button secondary"
                disabled={busy || !ready}
                onClick={() => act("review")}
              >
                Mark as reviewed
              </button>
            )}
            <button
              className="button secondary"
              disabled={busy || !ready}
              onClick={() => act("reopen")}
            >
              Reopen for editing
            </button>
          </div>
        </>
      ) : (
        <p className="notice">
          The student is editing this draft. Review actions become available
          after submission.
        </p>
      )}
      {message && (
        <p role="status" className="mt-3">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="error mt-3">
          {error}
        </p>
      )}
    </div>
  );
}
