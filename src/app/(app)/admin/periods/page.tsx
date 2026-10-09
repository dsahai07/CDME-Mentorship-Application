import { requireUser } from "@/lib/auth";
import { list } from "@/modules/periods";
import { savePeriod } from "@/modules/periods/actions";
import {
  dateLabel,
  localInput,
  monthDates,
  monthKey,
  periodStatus,
} from "@/lib/dates";
import { PageHeader } from "@/components/layout/page-header";
import { EntityDialog, type FormField } from "@/components/admin/entity-dialog";
import { Badge } from "@/components/ui/badge";
const fields: FormField[] = [
  { key: "month", label: "Calendar month", type: "month", required: true },
  {
    key: "opensAt",
    label: "Opens at (Eastern time)",
    type: "datetime-local",
    required: true,
  },
  {
    key: "dueAt",
    label: "Due at (Eastern time)",
    type: "datetime-local",
    required: true,
  },
  {
    key: "statusOverride",
    label: "Period status",
    type: "select",
    options: [
      { value: "AUTO", label: "Automatic (use opening and due dates)" },
      { value: "OPEN", label: "Open (allow late submissions)" },
      { value: "CLOSED", label: "Closed" },
      { value: "UPCOMING", label: "Upcoming" },
    ],
    help: "Use Open to permit submissions after the due date. Extending the due date adjusts the automatic closing time.",
  },
];
export default async function Periods() {
  const actor = await requireUser();
  const rows = await list(actor);
  const dates = monthDates(monthKey());
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Make time for reflection."
        description="Open each month, set due dates, and extend a period when needed."
      >
        <EntityDialog
          title="Create review period"
          buttonLabel="Add period"
          fields={fields}
          initial={{
            month: monthKey(),
            opensAt: localInput(dates.opensAt),
            dueAt: localInput(dates.dueAt),
            statusOverride: "AUTO",
          }}
          action={savePeriod}
        />
      </PageHeader>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Review period</th>
              <th>Opens (Eastern)</th>
              <th>Due (Eastern)</th>
              <th>Status</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.label}</strong>
                </td>
                <td>{dateLabel(p.opensAt, "MMM d, yyyy · h:mm a")}</td>
                <td>{dateLabel(p.dueAt, "MMM d, yyyy · h:mm a")}</td>
                <td>
                  <Badge status={periodStatus(p)} />
                  {p.statusOverride && (
                    <small className="block muted">Manual override</small>
                  )}
                </td>
                <td>
                  <EntityDialog
                    title={`Edit ${p.label}`}
                    fields={fields.map((f) =>
                      f.key === "month" ? { ...f, disabled: true } : f,
                    )}
                    initial={{
                      id: p.id,
                      month: p.month.toISOString().slice(0, 7),
                      opensAt: localInput(p.opensAt),
                      dueAt: localInput(p.dueAt),
                      statusOverride: p.statusOverride || "AUTO",
                    }}
                    action={savePeriod}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
