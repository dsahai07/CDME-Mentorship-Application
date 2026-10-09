"use client";
import { useTransition } from "react";
import { Check, Flag, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { reviewReflection } from "@/modules/reflections/actions";
export function ReviewActions({
  reflectionId,
  canReopen,
}: {
  reflectionId: string;
  canReopen: boolean;
}) {
  const [pending, start] = useTransition();
  const run = (status: string) =>
    start(async () => {
      const r = await reviewReflection({ reflectionId, status });
      if (!r.ok) toast.error(r.error);
      else
        toast.success(
          status === "REOPEN"
            ? "Reflection reopened"
            : "Review updated; student notified",
        );
    });
  return (
    <div className="review-actions">
      <div>
        <strong>Turn reflection into a conversation.</strong>
        <p className="small muted">
          Let your student know you’ve read their update.
        </p>
      </div>
      <div className="actions">
        {canReopen && (
          <button
            className="button ghost"
            disabled={pending}
            onClick={() => run("REOPEN")}
          >
            <RotateCcw size={15} />
            Reopen
          </button>
        )}
        <button
          className="button secondary"
          disabled={pending}
          onClick={() => run("FOLLOW_UP")}
        >
          <Flag size={15} />
          Flag follow-up
        </button>
        <button
          className="button"
          disabled={pending}
          onClick={() => run("REVIEWED")}
        >
          <Check size={16} />
          Mark reviewed
        </button>
      </div>
    </div>
  );
}
