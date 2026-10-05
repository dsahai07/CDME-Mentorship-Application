import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { studentForRead } from "@/lib/submissions";
import { AppError } from "@/lib/policy";
import { monthLabel } from "@/lib/months";
import { AppHeader } from "@/components/AppHeader";
import { HistoryTable } from "@/components/HistoryTable";
import { QuadGrid } from "@/components/QuadBox";
import { StatusBadge } from "@/components/StatusBadge";
export default async function StudentHistory({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; months?: string }>;
}) {
  const user = await requireUser("MANAGER");
  const { id } = await params;
  const query = await searchParams;
  const student = await studentForRead(user, id).catch((e) => {
    if (e instanceof AppError) notFound();
    throw e;
  });
  const submissions = await db.quadChartSubmission.findMany({
    where: { studentId: id },
    orderBy: { month: "desc" },
  });
  const count = query.months === "3" ? 3 : 6;
  return (
    <>
      <AppHeader user={user} />
      <main className="workspace">
        <Link className="back" href="/manager">
          ← Back to team
        </Link>
        <div className="page-intro">
          <div>
            <span className="eyebrow">STUDENT PROGRESS</span>
            <h1 className="mt-2">{student.name}</h1>
            <p className="muted">{student.jobTitle}</p>
          </div>
          <div className="actions">
            <Link className="button secondary" href={`/manager/students/${id}`}>
              History
            </Link>
            <Link
              className="button secondary"
              href={`/manager/students/${id}?view=timeline&months=3`}
            >
              3 charts
            </Link>
            <Link
              className="button secondary"
              href={`/manager/students/${id}?view=timeline&months=6`}
            >
              6 charts
            </Link>
          </div>
        </div>
        {query.view === "timeline" ? (
          <div className="timeline">
            <p className="muted mb-6">
              Most recent {count} available monthly charts. Months without a
              chart are omitted.
            </p>
            {submissions.slice(0, count).map((s) => (
              <article key={s.id}>
                <div className="page-intro">
                  <h2>
                    <Link href={`/submissions/${s.id}`}>
                      {monthLabel(s.month)}
                    </Link>
                  </h2>
                  <StatusBadge status={s.status} />
                </div>
                <QuadGrid answers={s} />
              </article>
            ))}
            {!submissions.length && <p>No charts yet.</p>}
          </div>
        ) : (
          <HistoryTable submissions={submissions} />
        )}
      </main>
    </>
  );
}
