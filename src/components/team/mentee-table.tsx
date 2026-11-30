import Link from "next/link";
import { ArrowUpRight, MessageSquare, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { dateLabel } from "@/lib/dates";
type Mentee = {
  id: string;
  name: string;
  jobTitle: string | null;
  reflections: {
    id: string;
    status: string;
    reviewStatus: string;
    submittedAt: Date | null;
    reviewer?: { name: string } | null;
    _count?: { comments: number };
  }[];
  divisions: { division: { name: string } }[];
};
export function MenteeTable({
  students,
  period,
  emptyTitle = "No students assigned yet.",
  emptyBody = "An administrator can connect you with your mentees.",
}: {
  students: Mentee[];
  period: { id: string; dueAt: Date };
  emptyTitle?: string;
  emptyBody?: string;
}) {
  if (!students.length)
    return (
      <div className="empty-state">
        <Users size={32} />
        <h2>{emptyTitle}</h2>
        <p>{emptyBody}</p>
      </div>
    );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Team</th>
            <th>Submission</th>
            <th>Review</th>
            <th>Comments</th>
            <th>Submitted</th>
            <th>
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => {
            const r = s.reflections[0];
            const commentCount = r?._count?.comments ?? 0;
            const actionLabel =
              r?.status === "SUBMITTED" && r.reviewStatus === "NOT_REVIEWED"
                ? "Review"
                : "Open";
            return (
              <tr key={s.id}>
                <td>
                  <Link className="person-cell" href={`/team/${s.id}`}>
                    <span className="avatar light">
                      {s.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    <span>
                      <strong>{s.name}</strong>
                      <small>{s.jobTitle || "Student"}</small>
                    </span>
                  </Link>
                </td>
                <td>
                  {s.divisions.map((d) => d.division.name).join(", ") || "—"}
                </td>
                <td>
                  <Badge status={r?.status || "NOT_STARTED"} />
                  {r?.submittedAt && r.submittedAt > period.dueAt && (
                    <Badge status="LATE" />
                  )}
                </td>
                <td>
                  {r?.status === "SUBMITTED" ? (
                    <div className="review-cell">
                      <Badge status={r.reviewStatus} />
                      {r.reviewer?.name && (
                        <small className="muted block">{r.reviewer.name}</small>
                      )}
                    </div>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td>
                  {commentCount > 0 ? (
                    <span className="comment-count-pill">
                      <MessageSquare size={12} />
                      {commentCount}
                    </span>
                  ) : (
                    <span className="muted">0</span>
                  )}
                </td>
                <td className="small muted">
                  {r?.submittedAt
                    ? dateLabel(r.submittedAt, "MMM d, yyyy")
                    : "—"}
                </td>
                <td>
                  <Link
                    className="button secondary small-button"
                    aria-label={`Open ${s.name} reflection`}
                    href={`/team/${s.id}/${period.id}`}
                  >
                    {actionLabel}
                    <ArrowUpRight size={14} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
