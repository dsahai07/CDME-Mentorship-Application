import { requireUser } from "@/lib/auth";
import { activeAssignment } from "@/lib/policy";
import { list } from "@/modules/mentorship";
import { options } from "@/modules/users";
import { assignMentor, endAssignment } from "@/modules/mentorship/actions";
import { dateLabel } from "@/lib/dates";
import { PageHeader } from "@/components/layout/page-header";
import { EntityDialog, ActionButton } from "@/components/admin/entity-dialog";
import { SourceBadge } from "@/components/ui/badge";
export default async function Assignments({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>;
}) {
  const actor = await requireUser();
  const { student } = await searchParams;
  const [rows, users] = await Promise.all([
    list(actor, student || undefined),
    options(actor),
  ]);
  const students = users.filter((u) => u.role === "STUDENT"),
    managers = users.filter((u) => u.role !== "STUDENT");
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Good mentorship starts with a connection."
        description="Assign mentors and preserve each student’s mentorship history."
      >
        <EntityDialog
          title="Assign a mentor"
          buttonLabel="Assign mentor"
          fields={[
            {
              key: "studentId",
              label: "Student",
              type: "select",
              options: students.map((u) => ({ value: u.id, label: u.name })),
            },
            {
              key: "managerId",
              label: "Manager",
              type: "select",
              options: managers.map((u) => ({ value: u.id, label: u.name })),
            },
            {
              key: "isPrimary",
              label: "Assignment type",
              type: "select",
              options: [
                {
                  value: "true",
                  label: "Primary mentor (replaces current primary)",
                },
                { value: "false", label: "Additional mentor" },
              ],
            },
          ]}
          initial={{
            studentId: student || students[0]?.id || "",
            managerId: managers[0]?.id || "",
            isPrimary: "true",
          }}
          action={assignMentor}
        />
      </PageHeader>
      <form className="filters">
        <label>
          Student
          <select name="student" defaultValue={student || ""}>
            <option value="">All students</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <button className="button secondary">View history</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Mentor</th>
              <th>Type & source</th>
              <th>Started</th>
              <th>Ended</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td>
                  <strong>{a.student.name}</strong>
                </td>
                <td>{a.manager.name}</td>
                <td>
                  {a.isPrimary ? "Primary" : "Additional"}
                  <SourceBadge source={a.source} />
                </td>
                <td>{dateLabel(a.startDate)}</td>
                <td>{a.endDate ? dateLabel(a.endDate) : "Active"}</td>
                <td>
                  {activeAssignment(a) && (
                    <ActionButton
                      label="End assignment"
                      action={endAssignment.bind(null, a.id)}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <div className="empty-state compact">No assignment history yet.</div>
        )}
      </div>
      <p className="small muted">
        Showing the latest 100 assignments. Filter by student to inspect their
        history.
      </p>
    </>
  );
}
