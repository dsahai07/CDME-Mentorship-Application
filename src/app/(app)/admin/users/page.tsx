import { requireUser } from "@/lib/auth";
import { list } from "@/modules/users";
import { saveUser } from "@/modules/users/actions";
import { PageHeader } from "@/components/layout/page-header";
import { EntityDialog, type FormField } from "@/components/admin/entity-dialog";
import { SourceBadge } from "@/components/ui/badge";
import { Pagination } from "@/components/reflections/history-timeline";
const fields: FormField[] = [
  { key: "name", label: "Full name", required: true },
  { key: "email", label: "OSU email", type: "email", required: true },
  { key: "jobTitle", label: "Role at CDME / job title" },
  {
    key: "role",
    label: "Access role",
    type: "select",
    options: [
      { value: "STUDENT", label: "Student" },
      { value: "MANAGER", label: "Manager" },
      { value: "ADMIN", label: "Administrator" },
      { value: "MANAGEMENT_ADMIN", label: "Management Admin (viewer)" },
      { value: "RESEARCHER", label: "Researcher (anonymized viewer)" },
    ],
  },
  {
    key: "isActive",
    label: "Account status",
    type: "select",
    options: [
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
  },
];
export default async function Users({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const actor = await requireUser();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const rows = await list(actor, page);
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="The people behind the progress."
        description="Provision accounts, manage access, and keep profiles up to date."
      >
        <EntityDialog
          title="Add a user"
          buttonLabel="Add user"
          fields={fields}
          initial={{ role: "STUDENT", isActive: "true", jobTitle: "" }}
          action={saveUser}
        />
      </PageHeader>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name & email</th>
              <th>Title</th>
              <th>Access role</th>
              <th>Status</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 30).map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.name}</strong>
                  <small className="block muted">{u.email}</small>
                </td>
                <td>
                  {u.jobTitle || "—"}
                  <SourceBadge source={u.jobTitleSource} />
                </td>
                <td>{u.role}</td>
                <td>{u.isActive ? "Active" : "Inactive"}</td>
                <td>
                  <EntityDialog
                    title={`Edit ${u.name}`}
                    fields={fields}
                    initial={{
                      id: u.id,
                      name: u.name,
                      email: u.email,
                      jobTitle: u.jobTitle || "",
                      role: u.role,
                      isActive: String(u.isActive),
                    }}
                    action={saveUser}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} hasMore={rows.length > 30} base="/admin/users" />
    </>
  );
}
