import { requireUser } from "@/lib/auth";
import { list } from "@/modules/divisions";
import { options } from "@/modules/users";
import { saveDivision, saveMember } from "@/modules/divisions/actions";
import { PageHeader } from "@/components/layout/page-header";
import { EntityDialog, type FormField } from "@/components/admin/entity-dialog";
const fields: FormField[] = [
  { key: "name", label: "Division name", required: true },
  { key: "description", label: "Description", type: "textarea" },
  {
    key: "isActive",
    label: "Status",
    type: "select",
    options: [
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
  },
];
export default async function Divisions() {
  const actor = await requireUser();
  const [rows, users] = await Promise.all([list(actor), options(actor)]);
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Connected by the work."
        description="Organize your community into divisions."
      >
        <EntityDialog
          title="Create division"
          buttonLabel="Add division"
          fields={fields}
          initial={{ isActive: "true", description: "" }}
          action={saveDivision}
        />
      </PageHeader>
      <div className="admin-card-grid">
        {rows.map((d) => (
          <article className="card admin-card" key={d.id}>
            <span className="eyebrow">
              {d.isActive ? "ACTIVE DIVISION" : "INACTIVE"}
            </span>
            <h2>{d.name}</h2>
            <p className="muted">{d.description || "No description added."}</p>
            <div className="member-pills">
              {d.members.map((m) => (
                <span className="pill" key={m.id}>
                  {m.user.name}
                </span>
              ))}
              {!d.members.length && (
                <p className="small muted">No members yet.</p>
              )}
            </div>
            <div className="actions">
              <EntityDialog
                title={`Edit ${d.name}`}
                fields={fields}
                initial={{
                  id: d.id,
                  name: d.name,
                  description: d.description || "",
                  isActive: String(d.isActive),
                }}
                action={saveDivision}
              />
              <EntityDialog
                title={`Manage ${d.name} membership`}
                buttonLabel="Manage members"
                fields={[
                  {
                    key: "userId",
                    label: "Person",
                    type: "select",
                    options: users.map((u) => ({ value: u.id, label: u.name })),
                  },
                  {
                    key: "remove",
                    label: "Action",
                    type: "select",
                    options: [
                      { value: "false", label: "Add to division" },
                      { value: "true", label: "Remove from division" },
                    ],
                  },
                ]}
                initial={{
                  divisionId: d.id,
                  remove: "false",
                  userId: users[0]?.id || "",
                }}
                action={saveMember}
              />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
