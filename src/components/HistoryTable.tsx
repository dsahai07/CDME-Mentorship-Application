import Link from "next/link";
import type { QuadChartSubmission } from "@prisma/client";
import { monthLabel } from "@/lib/months";
import { StatusBadge } from "./StatusBadge";
export function HistoryTable({
  submissions,
}: {
  submissions: Pick<
    QuadChartSubmission,
    "id" | "month" | "status" | "submittedAt"
  >[];
}) {
  return submissions.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Month</th>
            <th>Status</th>
            <th>Last submitted</th>
            <th>
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {submissions.map((s) => (
            <tr key={s.id}>
              <td>
                <strong>{monthLabel(s.month)}</strong>
              </td>
              <td>
                <StatusBadge status={s.status} />
              </td>
              <td>
                {s.submittedAt
                  ? s.submittedAt.toLocaleDateString("en-US", {
                      timeZone: "America/New_York",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "—"}
              </td>
              <td>
                <Link href={`/submissions/${s.id}`}>View chart →</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="panel empty">
      No charts yet. Your monthly reflections will appear here.
    </div>
  );
}
