import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { currentMonth, monthLabel } from "@/lib/months";
import { monthSchema } from "@/lib/validation";
import { AppHeader } from "@/components/AppHeader";
import { StatusBadge } from "@/components/StatusBadge";
import Form from "next/form";
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; status?: string }>;
}) {
  const user = await requireUser("MANAGER");
  const query = await searchParams;
  const parsed = monthSchema.safeParse(query.month);
  const month = parsed.success ? parsed.data : currentMonth();
  const [students, latest] = await Promise.all([
    db.user.findMany({
      where: { managerId: user.id, role: "STUDENT" },
      include: {
        submissions: {
          where: { month },
          select: { id: true, month: true, status: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    db.quadChartSubmission.groupBy({
      by: ["studentId"],
      where: {
        student: { managerId: user.id, role: "STUDENT" },
        submittedAt: { not: null },
      },
      _max: { submittedAt: true },
    }),
  ]);
  const latestByStudent = new Map(
    latest.map((s) => [s.studentId, s._max.submittedAt]),
  );
  const rows = students.map((student) => ({
    student,
    chart: student.submissions.find((s) => s.month === month),
    last: { submittedAt: latestByStudent.get(student.id) },
  }));
  const filtered = rows.filter(
    (row) =>
      !query.status || query.status === (row.chart?.status || "NOT_STARTED"),
  );
  return (
    <>
      <AppHeader user={user} />
      <main className="workspace">
        <div className="page-intro">
          <div>
            <span className="eyebrow">MENTORSHIP WORKSPACE</span>
            <h1 className="mt-2">Your team, moving forward.</h1>
            <p className="muted">
              A monthly view of your students’ progress and where you can help.
            </p>
          </div>
          <span className="muted">{monthLabel(month)}</span>
        </div>
        <div className="stats">
          {[
            ["Assigned students", rows.length],
            [
              "Awaiting submission",
              rows.filter((r) => !r.chart || r.chart.status === "DRAFT").length,
            ],
            [
              "Ready for review",
              rows.filter((r) => r.chart?.status === "SUBMITTED").length,
            ],
            [
              "Reviewed",
              rows.filter((r) => r.chart?.status === "REVIEWED").length,
            ],
          ].map(([label, value]) => (
            <div className="stat" key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <Form action="/manager" className="filters">
          <div>
            <label htmlFor="filter-month">Month</label>
            <input
              id="filter-month"
              name="month"
              type="month"
              defaultValue={month}
              min="2000-01"
              max={currentMonth()}
            />
          </div>
          <div>
            <label htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={query.status || ""}>
              <option value="">All statuses</option>
              <option value="NOT_STARTED">Not started</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="REVIEWED">Reviewed</option>
            </select>
          </div>
          <button className="button secondary">Apply filters</button>
        </Form>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Month status</th>
                <th>Last submitted</th>
                <th>Monthly chart</th>
                <th>Progress</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ student, chart, last }) => (
                <tr
                  key={student.id}
                  className={
                    !chart || chart.status === "DRAFT" ? "pending" : ""
                  }
                >
                  <td>
                    <strong>{student.name}</strong>
                    <div className="small muted">{student.jobTitle}</div>
                  </td>
                  <td>
                    <StatusBadge status={chart?.status || "NOT_STARTED"} />
                  </td>
                  <td>
                    {last?.submittedAt?.toLocaleDateString("en-US", {
                      timeZone: "America/New_York",
                      month: "short",
                      day: "numeric",
                    }) || "—"}
                  </td>
                  <td>
                    {chart ? (
                      <Link href={`/submissions/${chart.id}`}>
                        {chart.status === "SUBMITTED"
                          ? "Review chart"
                          : "View chart"}{" "}
                        →
                      </Link>
                    ) : (
                      <span className="muted">Not started</span>
                    )}
                  </td>
                  <td>
                    <Link href={`/manager/students/${student.id}`}>
                      History →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <p className="empty muted">No students match these filters.</p>
          )}
        </div>
        <p className="small muted mt-4">
          Scarlet markers identify students who haven’t submitted for the
          selected month.
        </p>
      </main>
    </>
  );
}
