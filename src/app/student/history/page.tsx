import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppHeader } from "@/components/AppHeader";
import { HistoryTable } from "@/components/HistoryTable";
export default async function History() {
  const user = await requireUser("STUDENT");
  const submissions = await db.quadChartSubmission.findMany({
    where: { studentId: user.id },
    orderBy: { month: "desc" },
  });
  return (
    <>
      <AppHeader user={user} />
      <main className="workspace">
        <Link className="back" href="/student">
          ← Back to your chart
        </Link>
        <div className="page-intro">
          <div>
            <span className="eyebrow">YOUR GROWTH, MONTH BY MONTH</span>
            <h1 className="mt-2">Submission history</h1>
            <p className="muted">
              Revisit your work, reflections, and manager feedback.
            </p>
          </div>
        </div>
        <HistoryTable submissions={submissions} />
        <div className="panel mt-6">
          <h3>Start or continue another month</h3>
          <form action="/student" className="filters mt-4">
            <div>
              <label htmlFor="history-month">Month</label>
              <input
                id="history-month"
                type="month"
                name="month"
                required
                min="2000-01"
              />
            </div>
            <button className="button secondary">Open month</button>
          </form>
        </div>
      </main>
    </>
  );
}
