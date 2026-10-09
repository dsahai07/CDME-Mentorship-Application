import Link from "next/link";
import { ArrowUpRight, Users } from "lucide-react";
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
  }[];
  divisions: { division: { name: string } }[];
};
export function MenteeTable({
  students,
  period,
}: {
  students: Mentee[];
  period: { id: string; dueAt: Date };
}) {
  if (!students.length)
    return (
      <div className="empty-state">
        <Users size={32} />
        <h2>No students assigned yet.</h2>
        <p>An administrator can connect you with your mentees.</p>
      </div>
    );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Division</th>
            <th>Submission</th>
            <th>Review</th>
            <th>Submitted</th>
            <th>
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => {
            const r = s.reflections[0];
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
                    <Badge status={r.reviewStatus} />
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td className="small muted">
                  {r?.submittedAt
                    ? dateLabel(r.submittedAt, "MMM d, yyyy")
                    : "—"}
                </td>
                <td>
                  <Link
                    className="icon-link"
                    aria-label={`Open ${s.name} reflection`}
                    href={`/team/${s.id}/${period.id}`}
                  >
                    <ArrowUpRight size={18} />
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
