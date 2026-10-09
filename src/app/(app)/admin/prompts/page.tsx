import { requireUser } from "@/lib/auth";
import { list } from "@/modules/prompts";
import { savePrompt } from "@/modules/prompts/actions";
import { PageHeader } from "@/components/layout/page-header";
import { EntityDialog, type FormField } from "@/components/admin/entity-dialog";
const fields: FormField[] = [
  {
    key: "key",
    label: "Stable key",
    required: true,
    help: "Lowercase letters and underscores, e.g. proud_of. The key cannot change after creation.",
  },
  { key: "label", label: "Question", required: true },
  { key: "helpText", label: "Help text", type: "textarea" },
  { key: "sortOrder", label: "Display order", type: "number", required: true },
  {
    key: "isActive",
    label: "Status",
    type: "select",
    options: [
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive (keeps historical answers)" },
    ],
  },
];
export default async function Prompts() {
  const actor = await requireUser();
  const rows = await list(actor, true);
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Better questions. Better conversations."
        description="Shape the reflection prompts. Past submissions keep their original question labels."
      >
        <EntityDialog
          title="Add a reflection prompt"
          buttonLabel="Add prompt"
          fields={fields}
          initial={{
            isActive: "true",
            sortOrder: String(rows.length + 1),
            helpText: "",
          }}
          action={savePrompt}
        />
      </PageHeader>
      <div className="card prompt-list">
        {rows.map((p) => (
          <article className="prompt-row" key={p.id}>
            <span className="prompt-order">
              {String(p.sortOrder).padStart(2, "0")}
            </span>
            <div>
              <h2>{p.label}</h2>
              <p className="muted small">{p.helpText || "No help text"}</p>
              <span className="small muted">
                {p.key} · {p.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <EntityDialog
              title="Edit reflection prompt"
              fields={fields.map((f) =>
                f.key === "key" ? { ...f, disabled: true } : f,
              )}
              initial={{
                id: p.id,
                key: p.key,
                label: p.label,
                helpText: p.helpText || "",
                sortOrder: String(p.sortOrder),
                isActive: String(p.isActive),
              }}
              action={savePrompt}
            />
          </article>
        ))}
      </div>
    </>
  );
}
