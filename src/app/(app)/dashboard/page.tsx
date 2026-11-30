import Link from "next/link";
import { redirect } from "next/navigation";
import { workspace } from "@/modules/development/service";
import { ManagementOverview } from "@/components/demo/history";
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
import { listMentees } from "@/modules/mentorship";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { MenteeTable } from "@/components/team/mentee-table";
export default async function Dashboard() {
  const user = await requireUser();
  if (user.role === "RESEARCHER") redirect("/historical-data");
  if (user.role === "MANAGEMENT_ADMIN") {
    const data = await workspace(user);
    return (
      <div className="prism-connected">
        <ManagementOverview students={data.students} expected={data.expected} />
      </div>
    );
  }
  const period = await periods.getCurrent(user);
  const [history, notices] = await Promise.all([
    reflections.listMine(user),
    notifications.listMine(user),
  ]);
  const current = history.find((r) => r.periodId === period?.id);
  const unread = notices.filter((n) => !n.readAt);
  const team =
    user.role !== "STUDENT" && period
      ? await listMentees(user, period.id)
      : null;
  return (
    <>
      <PageHeader
        eyebrow="YOUR MENTORSHIP WORKSPACE"
        title={`Welcome back, ${user.name.split(" ")[0]}.`}
        description={
          team
            ? "A little guidance can make a big difference. See how your team is doing."
            : "Take stock of your progress. Make space for what comes next."
        }
      >
        <span className="date-chip">
          <CalendarDays size={16} />
          {dateLabel(new Date(), "EEEE, MMMM d")}
        </span>
      </PageHeader>
      {team && period ? (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span>Students on this page</span>
              <strong>{Math.min(team.length, 30)}</strong>
              <small>Your mentorship community</small>
            </div>
            <div className="stat-card">
              <span>Reflections submitted</span>
              <strong>
                {
                  team
                    .slice(0, 30)
                    .filter((s) => s.reflections[0]?.status === "SUBMITTED")
                    .length
                }
                <em> / {Math.min(team.length, 30)}</em>
              </strong>
              <small>{period.label}</small>
            </div>
            <div className="stat-card">
              <span>Ready for review</span>
              <strong>
                {
                  team
                    .slice(0, 30)
                    .filter(
                      (s) =>
                        s.reflections[0]?.status === "SUBMITTED" &&
                        s.reflections[0]?.reviewStatus === "NOT_REVIEWED",
                    ).length
                }
              </strong>
              <small>Conversations waiting to happen</small>
            </div>
          </div>
          <div className="section-heading">
            <h2>Your team at a glance</h2>
            <Link className="text-link" href="/team">
              View my team <ArrowRight size={15} />
            </Link>
          </div>
          <MenteeTable students={team.slice(0, 30)} period={period} />
        </>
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
