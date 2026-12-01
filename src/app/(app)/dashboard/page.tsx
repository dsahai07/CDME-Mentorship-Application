import Link from "next/link";
import { workspace, researchDashboard } from "@/modules/development/service";
import { ManagementOverview } from "@/components/demo/history";
import { ResearchOverview } from "@/components/demo/research-overview";
import { academicYear } from "@/lib/academic-year";
import "@/components/demo/prism.css";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  MessageSquare,
  PanelsTopLeft,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { dateLabel, daysUntil, periodStatus } from "@/lib/dates";
import * as periods from "@/modules/periods";
import * as reflections from "@/modules/reflections";
import * as notifications from "@/modules/notifications";
import {
  getTeamDirectory,
  type TeamFilterStatus,
  type TeamSort,
} from "@/modules/mentorship";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { TeamExplorer } from "@/components/team/team-explorer";

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    division?: string;
    status?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const user = await requireUser();
  if (user.role === "RESEARCHER") {
    const analytics = await researchDashboard(user, { year: academicYear() });
    return (
      <div className="prism-connected">
        <ResearchOverview
          initial={analytics}
          mode="api"
          exportHref="/historical-data"
        />
      </div>
    );
  }
  if (user.role === "MANAGEMENT_ADMIN" || user.role === "ADMIN") {
    const data = await workspace(user);
    return (
      <div className="prism-connected">
        {user.role === "ADMIN" && (
          <div className="admin-quick-bar">
            <span className="eyebrow">PROGRAM ADMINISTRATION</span>
            <div className="actions">
              <Link className="button secondary small-button" href="/team">
                Review student reflections <ArrowRight size={14} />
              </Link>
              <Link
                className="button secondary small-button"
                href="/admin/users"
              >
                Users
              </Link>
              <Link
                className="button secondary small-button"
                href="/admin/assignments"
              >
                Assignments
              </Link>
              <Link
                className="button secondary small-button"
                href="/admin/periods"
              >
                Review periods
              </Link>
            </div>
          </div>
        )}
        <ManagementOverview
          students={data.students}
          expected={data.expected}
          studentLinkBase={user.role === "ADMIN" ? "/team" : "/historical-data"}
        />
      </div>
    );
  }
  const query = await searchParams;
  const period = await periods.getCurrent(user);
  const [history, notices] = await Promise.all([
    reflections.listMine(user),
    notifications.listMine(user),
  ]);
  const current = history.find((r) => r.periodId === period?.id);
  const unread = notices.filter((n) => !n.readAt);
  const directory =
    user.role !== "STUDENT" && period
      ? await getTeamDirectory(user, period.id, {
          q: query.q,
          divisionId: query.division,
          status: (query.status as TeamFilterStatus) || "all",
          sort: (query.sort as TeamSort) || "priority",
          page: Math.max(1, Number(query.page) || 1),
          pageSize: 20,
        })
      : null;
  const submissionPct =
    directory && directory.counts.all > 0
      ? Math.round((directory.counts.submitted / directory.counts.all) * 100)
      : 0;
  return (
    <>
      <PageHeader
        eyebrow="YOUR MENTORSHIP WORKSPACE"
        title={`Welcome back, ${user.name.split(" ")[0]}.`}
        description={
          directory
            ? "Find students quickly, focus on reflections awaiting feedback, and keep check-ins moving."
            : "Take stock of your progress. Make space for what comes next."
        }
      >
        <span className="date-chip">
          <CalendarDays size={16} />
          {dateLabel(new Date(), "EEEE, MMMM d")}
        </span>
      </PageHeader>
      {directory && period ? (
        <>
          <div className="stats-grid stats-grid-4">
            <div className="stat-card">
              <span>Assigned mentees</span>
              <strong>{directory.counts.all}</strong>
              <small>Active across your teams</small>
            </div>
            <div className="stat-card">
              <span>Reflections submitted</span>
              <strong>
                {directory.counts.submitted}
                <em> / {directory.counts.all}</em>
              </strong>
              <div className="stat-progress" aria-hidden="true">
                <div style={{ width: `${submissionPct}%` }} />
              </div>
              <small>
                {submissionPct}% for {period.label}
              </small>
            </div>
            <div className="stat-card">
              <span>Ready for review</span>
              <strong>{directory.counts.needsReview}</strong>
              <small>
                {directory.counts.followUp > 0
                  ? `+ ${directory.counts.followUp} flagged follow-up`
                  : "Conversations waiting to happen"}
              </small>
            </div>
            <div className="stat-card">
              <span>Reviewed</span>
              <strong>
                {directory.counts.reviewed}
                <em> / {directory.counts.submitted}</em>
              </strong>
              <small>Completed this period</small>
            </div>
          </div>
          <div className="section-heading">
            <h2>Find &amp; review your students</h2>
            <Link className="text-link" href="/team">
              Full team directory <ArrowRight size={15} />
            </Link>
          </div>
          <TeamExplorer
            basePath="/dashboard"
            period={period}
            counts={directory.counts}
            divisions={directory.divisions}
            priorityQueue={directory.priorityQueue}
            students={directory.items}
            totalFiltered={directory.totalFiltered}
            page={directory.page}
            pageSize={directory.pageSize}
            totalPages={directory.totalPages}
            filters={{
              q: query.q || "",
              divisionId: query.division || "",
              status: (query.status as TeamFilterStatus) || "all",
              sort: (query.sort as TeamSort) || "priority",
            }}
          />
        </>
      ) : user.role !== "STUDENT" ? (
        <section className="empty-state">
          <h2>No active review period yet.</h2>
          <p>
            Once a review period opens, your assigned mentees and reflection
            progress will appear here.
          </p>
        </section>
      ) : (
        <section className="dashboard-hero">
          <div className="hero-copy">
            <span className="eyebrow">A MOMENT TO REFLECT</span>
            <div className="hero-title">
              <h2>{period?.label || "Your next chapter"}</h2>
              {period && (
                <Badge status={current?.status || periodStatus(period)} />
              )}
            </div>
            <p>
              What moved you forward this month?
              <br />
              Capture the work, the questions, and the lessons.
            </p>
            <div className="hero-bottom">
              <Link className="button" href="/reflections">
                {current?.status === "SUBMITTED"
                  ? "View your reflection"
                  : current
                    ? "Continue reflection"
                    : "Start your reflection"}
                <ArrowRight size={17} />
              </Link>
              {period && (
                <span className="hero-due">
                  <Clock3 size={16} />
                  Due {dateLabel(period.dueAt, "MMM d")} ·{" "}
                  {daysUntil(period.dueAt) >= 0
                    ? `${daysUntil(period.dueAt)} days to go`
                    : "Past due"}
                </span>
              )}
            </div>
          </div>
          <div className="mini-quad" aria-hidden="true">
            <div>
              <PanelsTopLeft />
              <span>The work</span>
            </div>
            <div>
              <MessageSquare />
              <span>The questions</span>
            </div>
            <div>
              <ArrowUpRight />
              <span>What’s next</span>
            </div>
            <div>
              <span className="mini-spark">✳</span>
              <span>The lessons</span>
            </div>
          </div>
        </section>
      )}
      <div className="dashboard-columns">
        {user.role === "STUDENT" && (
          <section>
            <div className="section-heading">
              <div>
                <h2>Your recent reflections</h2>
                <p className="muted small">Every month is part of your story.</p>
              </div>
              <Link className="text-link" href="/reflections/history">
                View history <ArrowRight size={15} />
              </Link>
            </div>
            <div className="card recent-list">
              {history.slice(0, 3).map((r) => (
                <Link
                  href={`/reflections/${r.periodId}`}
                  key={r.id}
                  className="recent-row"
                >
                  <div className="month-tile">
                    <span>{dateLabel(r.period.month, "MMM")}</span>
                    <strong>{r.period.month.getUTCFullYear()}</strong>
                  </div>
                  <div className="recent-name">
                    <strong>{r.period.label}</strong>
                    <small>
                      {r.submittedAt
                        ? `Submitted ${dateLabel(r.submittedAt)}`
                        : "Saved draft"}
                    </small>
                  </div>
                  <Badge
                    status={
                      r.reviewStatus === "NOT_REVIEWED"
                        ? r.status
                        : r.reviewStatus
                    }
                  />
                  <ArrowUpRight size={16} />
                </Link>
              ))}
              {!history.length && (
                <div className="empty-state compact">
                  <PanelsTopLeft />
                  <h3>A fresh start.</h3>
                  <p>Your monthly reflections will appear here.</p>
                </div>
              )}
            </div>
          </section>
        )}
        <section>
          <div className="section-heading">
            <div>
              <h2>Keep the conversation going</h2>
              <p className="muted small">
                Updates from your mentorship workspace.
              </p>
            </div>
          </div>
          <div className="card feedback-card">
            {unread.length ? (
              <>
                {unread.slice(0, 3).map((n) => (
                  <Link
                    className="feedback-item"
                    href="/notifications"
                    key={n.id}
                  >
                    <span className="feedback-icon">
                      <MessageSquare size={18} />
                    </span>
                    <span>
                      <strong>{n.title}</strong>
                      <small>{n.body}</small>
                    </span>
                  </Link>
                ))}
                <Link className="text-link" href="/notifications">
                  All notifications <ArrowRight size={15} />
                </Link>
              </>
            ) : (
              <>
                <div className="feedback-icon">
                  <MessageSquare size={22} />
                </div>
                <h3>You’re all caught up.</h3>
                <p className="muted">
                  Feedback and updates will appear here when there’s something
                  new.
                </p>
              </>
            )}
          </div>
        </section>
      </div>
      <div className="reflection-tip">
        <span>THE REFLECTION REMINDER</span>
        <p>
          Progress isn’t always a finished project. Sometimes it’s a better
          question.
        </p>
      </div>
    </>
  );
}
