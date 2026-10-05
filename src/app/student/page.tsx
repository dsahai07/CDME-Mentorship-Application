import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { currentMonth, monthsBack, monthLabel } from "@/lib/months";
import { monthSchema } from "@/lib/validation";
import { AppHeader } from "@/components/AppHeader";
import { StudentForm } from "@/components/StudentForm";
import { QuadGrid } from "@/components/QuadBox";
import { StatusBadge } from "@/components/StatusBadge";
export default async function StudentPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireUser("STUDENT");
  const query = await searchParams;
  const parsed = monthSchema.safeParse(query.month);
  const month = parsed.success ? parsed.data : currentMonth();
  const submissions = await db.quadChartSubmission.findMany({
    where: { studentId: user.id },
    orderBy: { month: "desc" },
  });
  const selected = submissions.find((s) => s.month === month);
  const locked = selected && selected.status !== "DRAFT";
  const months = [
    ...new Set([
      ...monthsBack(
        12 * (Number(currentMonth().slice(0, 4)) - 2000) +
          Number(currentMonth().slice(5)),
      ),
      month,
      ...submissions.map((s) => s.month),
    ]),
  ]
    .filter(
      (m) => !submissions.some((s) => s.month === m && s.status !== "DRAFT"),
    )
    .sort()
    .reverse();
  return (
    <>
      <AppHeader user={user}>
        {!locked && (
          <button className="button" form="quad-form" type="submit">
            Submit
          </button>
        )}
      </AppHeader>
      <main className="workspace">
        {locked ? (
          <>
            <div className="page-intro">
              <div>
                <span className="eyebrow">YOUR MONTHLY REFLECTION</span>
                <h2>{monthLabel(month)}</h2>
              </div>
              <StatusBadge status={selected.status} />
            </div>
            <div className="notice">
              This chart is submitted and read-only.{" "}
              <Link href={`/submissions/${selected.id}`}>View feedback</Link> or{" "}
              <Link href="/student/history">
                choose another month in history
              </Link>
              . Your manager can reopen it for editing.
            </div>
            <QuadGrid answers={selected} />
          </>
        ) : (
          <StudentForm
            key={month}
            month={month}
            months={months}
            initial={selected || null}
            studentId={user.id}
          />
        )}
      </main>
    </>
  );
}
