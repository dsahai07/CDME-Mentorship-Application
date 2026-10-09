import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  QuadChart,
  type QuadAnswer,
  type QuadPrompt,
} from "@/components/quad/quad-chart";
import { dateLabel } from "@/lib/dates";
type HistoryItem = {
  id: string;
  periodId: string;
  status: string;
  reviewStatus: string;
  submittedAt: Date | null;
  period: { label: string; dueAt: Date };
  answers: (QuadAnswer & { prompt: QuadPrompt })[];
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
      {items.map((r) => (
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
                </span>
              </div>
              <div className="history-badges">
                <Badge status={r.status} />
                {r.status === "SUBMITTED" && <Badge status={r.reviewStatus} />}
                {r.submittedAt && r.submittedAt > r.period.dueAt && (
                  <Badge status="LATE" />
                )}
                <span className="expand-label">View chart +</span>
              </div>
            </summary>
            <div className="history-content">
              <QuadChart
                mode="readonly"
                prompts={r.answers.map((a) => a.prompt)}
                answers={r.answers}
              />
              <Link
                className="text-link"
                href={
                  studentId
                    ? `/team/${studentId}/${r.periodId}`
                    : `/reflections/${r.periodId}`
                }
              >
                Open reflection & discussion <ArrowUpRight size={16} />
              </Link>
            </div>
          </details>
        </article>
      ))}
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
