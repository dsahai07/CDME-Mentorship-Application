import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listMine } from "@/modules/notifications";
import { markNotificationRead } from "@/modules/notifications/actions";
import { PageHeader } from "@/components/layout/page-header";
import { ActionButton } from "@/components/admin/entity-dialog";
import { Pagination } from "@/components/reflections/history-timeline";
import { dateLabel } from "@/lib/dates";
export default async function Notifications({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const actor = await requireUser();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const rows = await listMine(actor, page);
  return (
    <>
      <PageHeader
        eyebrow="STAY CONNECTED"
        title="Your notifications."
        description="Feedback, reminders, and moments worth coming back to."
      >
        <ActionButton
          label="Mark all as read"
          action={markNotificationRead.bind(null, undefined)}
        />
      </PageHeader>
      <div className="card notification-list">
        {rows.slice(0, 30).map((n) => (
          <article
            className={`notification-row ${n.readAt ? "" : "unread"}`}
            key={n.id}
          >
            <div>
              <span className="eyebrow">{n.type.replaceAll("_", " ")}</span>
              <h2>{n.title}</h2>
              <p>{n.body}</p>
              <time className="small muted">
                {dateLabel(n.createdAt, "MMM d, yyyy · h:mm a")}
              </time>
              <div className="actions">
                {n.reflectionId ? (
                  <Link
                    href={`/reflection/${n.reflectionId}`}
                    className="text-link"
                  >
                    Open reflection →
                  </Link>
                ) : (
                  n.periodId && (
                    <Link
                      href={`/reflections/${n.periodId}`}
                      className="text-link"
                    >
                      Open period →
                    </Link>
                  )
                )}
              </div>
            </div>
            {!n.readAt && (
              <ActionButton
                label="Mark read"
                action={markNotificationRead.bind(null, n.id)}
              />
            )}
          </article>
        ))}
        {!rows.length && (
          <div className="empty-state">
            <h2>All quiet for now.</h2>
            <p>Your next update will appear here.</p>
          </div>
        )}
      </div>
      <Pagination
        page={page}
        hasMore={rows.length > 30}
        base="/notifications"
      />
    </>
  );
}
