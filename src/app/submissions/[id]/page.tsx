import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { submissionForRead } from "@/lib/submissions";
import { AppError } from "@/lib/policy";
import { monthLabel } from "@/lib/months";
import { AppHeader } from "@/components/AppHeader";
import { QuadGrid } from "@/components/QuadBox";
import { StatusBadge } from "@/components/StatusBadge";
import { ManagerControls } from "@/components/ManagerControls";
export default async function Detail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const submission = await submissionForRead(user, id).catch((e) => {
    if (e instanceof AppError) notFound();
    throw e;
  });
  return (
    <>
      <AppHeader user={user} />
      <main className="workspace">
        <Link
          className="back"
          href={
            user.role === "STUDENT"
              ? "/student/history"
              : `/manager/students/${submission.studentId}`
          }
        >
          ← Back to history
        </Link>
        <div className="page-intro">
          <div>
            <span className="eyebrow">
              {submission.student.name} / MONTHLY REFLECTION
            </span>
            <h1 className="mt-2">{monthLabel(submission.month)}</h1>
          </div>
          <StatusBadge status={submission.status} />
        </div>
        {submission.status === "DRAFT" && user.role === "STUDENT" && (
          <div className="notice">
            This chart is a draft.{" "}
            <Link href={`/student?month=${submission.month}`}>
              Continue editing →
            </Link>
          </div>
        )}
        <QuadGrid answers={submission} />
        <section className="panel mt-8">
          <h2>Manager feedback</h2>
          <div className="thread">
            {submission.comments.length ? (
              submission.comments.map((c) => (
                <article key={c.id} className="comment">
                  <strong>{c.manager.name}</strong>
                  <span className="muted small ml-3">
                    {c.createdAt.toLocaleDateString("en-US", {
                      timeZone: "America/New_York",
                    })}
                  </span>
                  <p>{c.body}</p>
                </article>
              ))
            ) : (
              <p className="muted">No feedback yet.</p>
            )}
          </div>
          {user.role === "MANAGER" && (
            <ManagerControls id={submission.id} status={submission.status} />
          )}
        </section>
      </main>
    </>
  );
}
