import Link from "next/link";
import { ArrowUpRight, CalendarDays, LockKeyhole, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  QuadChart,
  type QuadAnswer,
  type QuadPrompt,
} from "@/components/quad/quad-chart";
import { QuadAttachmentsGallery } from "@/components/quad/quad-attachments";
import type { PhotoAttachment } from "@/lib/photos";
import { dateLabel } from "@/lib/dates";
type HistoryComment = {
  id: string;
  body: string;
  visibility: string;
  createdAt: Date;
  promptId: string | null;
  author: { name: string; role: string };
};
type HistoryItem = {
  id: string;
  periodId: string;
  status: string;
  reviewStatus: string;
  submittedAt: Date | null;
  reviewedAt?: Date | null;
  reviewer?: { name: string } | null;
  period: { label: string; dueAt: Date };
  answers: (QuadAnswer & { prompt: QuadPrompt })[];
  attachments?: PhotoAttachment[];
  comments?: HistoryComment[];
};
export function HistoryTimeline({
  items,
  studentId,
}: {
  items: HistoryItem[];
  studentId?: string;
}) {
  if (!items.length)
    return (
      <div className="empty-state">
        <CalendarDays size={30} />
        <h2>Your story starts here.</h2>
        <p>
          Submitted reflections and saved drafts will appear here, month by
          month.
        </p>
      </div>
    );
  return (
    <div className="history-timeline">
      {items.map((r) => {
        const comments = r.comments ?? [];
        const firstSnippet = r.answers.find((a) => a.body.trim())?.body.trim();
        return (
          <article className="history-item" key={r.id}>
            <span className="timeline-dot" />
            <details>
              <summary>
                <div className="history-month">
                  <span className="eyebrow">MONTHLY REFLECTION</span>
                  <h2>{r.period.label}</h2>
                  <span className="small muted">
                    {r.submittedAt
                      ? `Submitted ${dateLabel(r.submittedAt)}`
                      : "A work in progress"}
                    {r.reviewer?.name && ` · Reviewed by ${r.reviewer.name}`}
                  </span>
                  {firstSnippet && (
                    <p className="history-snippet">{firstSnippet}</p>
                  )}
                </div>
                <div className="history-badges">
                  <Badge status={r.status} />
                  {r.status === "SUBMITTED" && (
                    <Badge status={r.reviewStatus} />
                  )}
                  {r.submittedAt && r.submittedAt > r.period.dueAt && (
                    <Badge status="LATE" />
                  )}
                  {comments.length > 0 && (
                    <span className="comment-count-pill">
                      <MessageSquare size={12} />
                      {comments.length}{" "}
                      {comments.length === 1 ? "comment" : "comments"}
                    </span>
                  )}
                  <span className="expand-label">View chart +</span>
                </div>
              </summary>
              <div className="history-content">
                <QuadChart
                  mode="readonly"
                  compact
                  prompts={r.answers.map((a) => a.prompt)}
                  answers={r.answers}
                />
                {r.attachments && r.attachments.length > 0 && (
                  <section className="quad-attachments-card" aria-label="Attached images">
                    <QuadAttachmentsGallery photos={r.attachments} />
                  </section>
                )}
                {(comments.length > 0 || r.reviewer) && (
                  <div className="history-feedback-summary">
                    <div className="history-feedback-head">
                      <strong>
                        <MessageSquare size={15} /> Manager feedback &amp;
                        discussion
                      </strong>
                      {r.reviewer && r.reviewedAt && (
                        <span className="small muted">
                          {r.reviewStatus === "FOLLOW_UP"
                            ? "Follow-up requested"
                            : "Reviewed"}{" "}
                          by {r.reviewer.name} on {dateLabel(r.reviewedAt)}
                        </span>
                      )}
                    </div>
                    {comments.length > 0 ? (
                      <div className="history-comment-list">
                        {comments.map((c) => {
                          const promptLabel = c.promptId
                            ? r.answers.find((a) => a.promptId === c.promptId)
                                ?.promptLabelSnapshot ||
                              r.answers.find((a) => a.promptId === c.promptId)
                                ?.prompt.label
                            : null;
                          return (
                            <div className="history-comment-item" key={c.id}>
                              <div className="comment-heading">
                                <strong>{c.author.name}</strong>
                                {promptLabel && (
                                  <span className="history-section-tag">
                                    {promptLabel}
                                  </span>
                                )}
                                {c.visibility === "MANAGER_ONLY" && (
                                  <span className="private-label">
                                    <LockKeyhole size={11} />
                                    Mentors only
                                  </span>
                                )}
                                <time className="small muted">
                                  {dateLabel(c.createdAt, "MMM d, h:mm a")}
                                </time>
                              </div>
                              <p>{c.body}</p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="small muted">No comments recorded yet.</p>
                    )}
                  </div>
                )}
                <Link
                  className="text-link"
                  href={
                    studentId
                      ? `/team/${studentId}/${r.periodId}`
                      : `/reflections/${r.periodId}`
                  }
                >
                  Open reflection &amp; discussion <ArrowUpRight size={16} />
                </Link>
              </div>
            </details>
          </article>
        );
      })}
    </div>
  );
}
export function Pagination({
  page,
  hasMore,
  base,
  query = "",
}: {
  page: number;
  hasMore: boolean;
  base: string;
  query?: string;
}) {
  return (
    <nav aria-label="Pagination" className="pagination">
      {page > 1 ? (
        <Link
          className="button secondary small-button"
          href={`${base}?${query}page=${page - 1}`}
        >
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="small muted">Page {page}</span>
      {hasMore ? (
        <Link
          className="button secondary small-button"
          href={`${base}?${query}page=${page + 1}`}
        >
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
