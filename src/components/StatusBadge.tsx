export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`status status-${status}`}>
      {(
        {
          DRAFT: "Draft",
          SUBMITTED: "Submitted",
          REVIEWED: "Reviewed",
          NOT_STARTED: "Not started",
        } as Record<string, string>
      )[status] || status}
    </span>
  );
}
