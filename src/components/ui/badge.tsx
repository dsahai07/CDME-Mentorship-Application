import { cn } from "@/lib/utils";
const labels: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  REVIEWED: "Reviewed",
  FOLLOW_UP: "Follow-up",
  NOT_REVIEWED: "Awaiting review",
  OPEN: "Open",
  CLOSED: "Closed",
  UPCOMING: "Upcoming",
  LATE: "Late",
  NOT_STARTED: "Not started",
};
export function Badge({ status }: { status: string }) {
  return (
    <span className={cn("badge", `badge-${status.toLowerCase()}`)}>
      {labels[status] || status}
    </span>
  );
}
export function SourceBadge({ source }: { source: string | null }) {
  return source ? (
    <span className="source-badge">
      {source === "DIRECTORY"
        ? "From OSU directory"
        : source === "IMPORT"
          ? "Imported"
          : "Edited by you/admin"}
    </span>
  ) : null;
}
