import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquare, CheckCircle2, Clock3, ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import {
  canEditReflection,
  canReopen,
  canReview,
  canSeeManagerOnlyComments,
} from "@/lib/policy";
import { dateLabel, periodStatus } from "@/lib/dates";
import * as periods from "@/modules/periods";
import * as prompts from "@/modules/prompts";
import * as reflections from "@/modules/reflections";
import * as comments from "@/modules/comments";
import { PageHeader } from "@/components/layout/page-header";
import { PeriodSelect } from "@/components/periods/period-select";
import { QuadAttachmentsGallery } from "@/components/quad/quad-attachments";
import { QuadEditor } from "@/components/quad/quad-editor";
import { QuadChart } from "@/components/quad/quad-chart";
import { Badge } from "@/components/ui/badge";
import { Discussion } from "@/components/comments/discussion";
import { ReviewActions } from "./review-actions";
import { Pagination } from "./history-timeline";
import { ActionButton } from "@/components/admin/entity-dialog";
import { createBackfill } from "@/modules/reflections/actions";

export async function ReflectionPage({
  periodId,
  studentId,
  commentPage = 1,
}: {
  periodId: string;
  studentId?: string;
  commentPage?: number;
}) {
  const actor = await requireUser();
  const period = await periods.get(actor, periodId);
  if (!period) notFound();
  const [allPeriods, activePrompts, reflection, student] = await Promise.all([
    periods.list(actor),
    prompts.list(actor),
    studentId
      ? reflections.getForReview(actor, studentId, periodId)
      : reflections.getOrCreateDraft(actor, periodId),
    studentId
      ? reflections.studentProfile(actor, studentId)
      : Promise.resolve(actor),
  ]).catch((error) => {
    if (error instanceof AppError) notFound();
    throw error;
  });
  const mentors = reflection?.student.mentors.map((a) => a.managerId) || [];
  const editable = reflection
    ? canEditReflection(actor, reflection, period)
    : false;
  const thread = reflection
    ? await comments.listForReflection(actor, reflection.id, commentPage)
    : [];
  const privateVisible = reflection
    ? canSeeManagerOnlyComments(actor, reflection, mentors)
    : false;
  const displayPrompts =
    reflection &&
    (!editable ||
      (studentId && !(actor.role === "ADMIN" && reflection.status === "DRAFT")))
      ? reflection.answers.map((a) => a.prompt)
      : activePrompts;
  const pageBase = studentId
    ? `/team/${studentId}/${periodId}`
    : `/reflections/${periodId}`;
  const isManagerView =
    Boolean(studentId) &&
    Boolean(reflection) &&
    !(actor.role === "ADMIN" && reflection?.status === "DRAFT");
  const generalComments = thread.slice(0, 50).filter((c) => !c.promptId);
  const totalComments = thread.length;

  return (
    <>
      {studentId && (
        <div className="review-breadcrumbs">
          <Link className="back-link" href="/team">
            <ArrowLeft size={14} /> Team directory
          </Link>
          <Link className="back-link" href={`/team/${studentId}`}>
            {student.name}’s history
          </Link>
        </div>
      )}
      <PageHeader
        eyebrow={studentId ? "MENTOR REVIEW" : "YOUR MONTHLY REFLECTION"}
        title={
          studentId
            ? `${student.name}’s reflection`
            : "A month in four questions."
        }
        description={
          studentId
            ? "Review the four-quadrant summary alongside your comments and approval controls."
            : "Celebrate the work, surface the challenges, and look ahead."
        }
      >
        <PeriodSelect
          periods={allPeriods}
          selected={period.id}
          base={studentId ? `/team/${studentId}` : "/reflections"}
        />
      </PageHeader>
      <div className="reflection-profile">
        <div className="person-cell">
          <span className="avatar light large">
            {student.name
              .split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")}
          </span>
          <span>
            <strong>{student.name}</strong>
            <small>
              {reflection?.status === "SUBMITTED"
                ? reflection.studentTitleSnapshot || "CDME student"
                : student.jobTitle || "CDME student"}
            </small>
          </span>
        </div>
        <div className="reflection-meta">
          <strong>{period.label}</strong>
          <span>Due {dateLabel(period.dueAt, "MMM d, yyyy · h:mm a zzz")}</span>
        </div>
        <Badge status={periodStatus(period)} />
        {reflection && (
          <>
            <Badge status={reflection.status} />
            {reflection.status === "SUBMITTED" && (
              <Badge status={reflection.reviewStatus} />
            )}
            {reflection.submittedAt &&
              reflection.submittedAt > period.dueAt && <Badge status="LATE" />}
          </>
        )}
      </div>
      {reflection ? (
        isManagerView ? (
          <div className="manager-review-workspace">
            <section
              className="manager-quad-summary"
              aria-label="Quad chart summary"
            >
              <div className="summary-bar">
                <div>
                  <span className="eyebrow">QUAD CHART SUMMARY</span>
                  <h2>{period.label} submission</h2>
                </div>
                <div className="summary-bar-meta">
                  {reflection.submittedAt ? (
                    <span>
                      <CheckCircle2 size={14} /> Submitted{" "}
                      {dateLabel(reflection.submittedAt, "MMM d, yyyy")}
                    </span>
                  ) : (
                    <span>
                      <Clock3 size={14} /> Saved draft
                    </span>
                  )}
                  <span>
                    <MessageSquare size={14} /> {totalComments}{" "}
                    {totalComments === 1 ? "comment" : "comments"}
                  </span>
                </div>
              </div>
              <QuadChart
                mode="readonly"
                compact
                prompts={displayPrompts}
                answers={reflection.answers}
                comments={(id) => (
                  <Discussion
                    reflectionId={reflection.id}
                    promptId={id}
                    comments={thread
                      .slice(0, 50)
                      .filter((c) => c.promptId === id)}
                    actorId={actor.id}
                    canPrivate={privateVisible}
                    canComment={
                      reflection.status === "SUBMITTED" &&
                      actor.role !== "MANAGEMENT_ADMIN"
                    }
                  />
                )}
              />
              {reflection.attachments.length > 0 && (
                <section className="quad-attachments-card" aria-label="Attached images">
                  <QuadAttachmentsGallery photos={reflection.attachments} />
                </section>
              )}
            </section>
            <aside
              className="manager-comment-dock"
              aria-label="Comments and review actions"
            >
              <div className="card review-status-card">
                <span className="eyebrow">REVIEW &amp; FEEDBACK</span>
                <div className="review-status-row">
                  <strong>Status</strong>
                  <Badge
                    status={
                      reflection.status === "SUBMITTED"
                        ? reflection.reviewStatus
                        : reflection.status
                    }
                  />
                </div>
                {reflection.reviewedAt && (
                  <p className="small muted">
                    Last reviewed {dateLabel(reflection.reviewedAt, "MMM d, yyyy · h:mm a")}
                  </p>
                )}
                <p className="small muted">
                  Read the quad chart summary on the left, then post general
                  feedback or section-specific notes.
                </p>
              </div>
              {reflection.status === "SUBMITTED" ? (
                <Discussion
                  reflectionId={reflection.id}
                  comments={generalComments}
                  actorId={actor.id}
                  canPrivate={privateVisible}
                  canComment={actor.role !== "MANAGEMENT_ADMIN"}
                />
              ) : (
                <div className="card review-status-card">
                  <p className="small muted">
                    Comments and review actions unlock once the student submits
                    their reflection.
                  </p>
                </div>
              )}
              {(commentPage > 1 || thread.length > 50) && (
                <Pagination
                  base={pageBase}
                  page={commentPage}
                  hasMore={thread.length > 50}
                />
              )}
              {canReview(actor, reflection, mentors) && (
                <ReviewActions
                  reflectionId={reflection.id}
                  canReopen={canReopen(actor, reflection, mentors)}
                />
              )}
            </aside>
          </div>
        ) : (
          <>
            {!studentId &&
              (reflection.reviewStatus !== "NOT_REVIEWED" ||
                totalComments > 0) && (
                <div className="card student-feedback-banner">
                  <div>
                    <span className="eyebrow">MENTOR FEEDBACK</span>
                    <strong>
                      {reflection.reviewStatus === "REVIEWED"
                        ? "Your reflection has been reviewed."
                        : reflection.reviewStatus === "FOLLOW_UP"
                          ? "Your mentor flagged this reflection for follow-up."
                          : "Your mentor left comments on your reflection."}
                    </strong>
                    <p className="small muted">
                      {totalComments}{" "}
                      {totalComments === 1 ? "comment" : "comments"} recorded
                      below.
                      {reflection.reviewedAt &&
                        ` · Updated ${dateLabel(reflection.reviewedAt, "MMM d, yyyy")}`}
                    </p>
                  </div>
                  <Badge status={reflection.reviewStatus} />
                </div>
              )}
            <QuadEditor
              key={reflection.id}
              reflectionId={reflection.id}
              initialVersion={reflection.version}
              initialAnswers={reflection.answers}
              initialAttachments={reflection.attachments}
              initialStatus={reflection.status}
              editable={editable}
              prompts={displayPrompts}
            />
            {!studentId && thread.some((c) => c.promptId) && (
              <section className="section-space">
                <h2>Feedback on your answers</h2>
                <div className="section-feedback-grid">
                  {reflection.answers.map(
                    (a) =>
                      thread.some((c) => c.promptId === a.promptId) && (
                        <div className="card section-feedback-card" key={a.promptId}>
                          <h3>{a.promptLabelSnapshot}</h3>
                          <Discussion
                            reflectionId={reflection.id}
                            promptId={a.promptId}
                            comments={thread
                              .slice(0, 50)
                              .filter((c) => c.promptId === a.promptId)}
                            actorId={actor.id}
                            canPrivate={false}
                            canComment={reflection.status === "SUBMITTED"}
                          />
                        </div>
                      ),
                  )}
                </div>
              </section>
            )}
            {reflection.status === "SUBMITTED" && (
              <Discussion
                reflectionId={reflection.id}
                comments={generalComments}
                actorId={actor.id}
                canPrivate={privateVisible}
                canComment={actor.role !== "MANAGEMENT_ADMIN"}
              />
            )}
            {(commentPage > 1 || thread.length > 50) && (
              <Pagination
                base={pageBase}
                page={commentPage}
                hasMore={thread.length > 50}
              />
            )}
          </>
        )
      ) : (
        <div className="empty-state">
          <h2>
            {studentId
              ? "This reflection hasn’t been started."
              : "This period isn’t open."}
          </h2>
          <p>
            {studentId
              ? "Check back once your student has begun their monthly reflection."
              : "Choose an open review period to begin a new reflection."}
          </p>
          {actor.role === "ADMIN" && studentId && (
            <ActionButton
              label="Create backfill reflection"
              action={createBackfill.bind(null, studentId, periodId)}
              secondary={false}
            />
          )}
        </div>
      )}
    </>
  );
}
