import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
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
  const [allPeriods, activePrompts, reflection] = await Promise.all([
    periods.list(actor),
    prompts.list(actor),
    studentId
      ? reflections.getForReview(actor, studentId, periodId)
      : reflections.getOrCreateDraft(actor, periodId),
  ]);
  const student = studentId
    ? await reflections.studentProfile(actor, studentId)
    : actor;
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
  return (
    <>
      <PageHeader
        eyebrow={studentId ? "MENTOR REVIEW" : "YOUR MONTHLY REFLECTION"}
        title={
          studentId
            ? `${student.name}’s reflection`
            : "A month in four questions."
        }
        description={
          studentId
            ? "Listen to the progress. Make room for the questions."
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
        <>
          {studentId &&
          !(actor.role === "ADMIN" && reflection.status === "DRAFT") ? (
            <QuadChart
              mode="readonly"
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
          ) : (
            <QuadEditor
              key={reflection.id}
              reflectionId={reflection.id}
              initialVersion={reflection.version}
              initialAnswers={reflection.answers}
              initialStatus={reflection.status}
              editable={editable}
              prompts={displayPrompts}
            />
          )}
          {!studentId && thread.some((c) => c.promptId) && (
            <section className="section-space">
              <h2>Feedback on your answers</h2>
              {reflection.answers.map(
                (a) =>
                  thread.some((c) => c.promptId === a.promptId) && (
                    <div key={a.promptId}>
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
            </section>
          )}
          {reflection.status === "SUBMITTED" && (
            <Discussion
              reflectionId={reflection.id}
              comments={thread.slice(0, 50).filter((c) => !c.promptId)}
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
          {canReview(actor, reflection, mentors) && (
            <ReviewActions
              reflectionId={reflection.id}
              canReopen={canReopen(actor, reflection, mentors)}
            />
          )}
        </>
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
