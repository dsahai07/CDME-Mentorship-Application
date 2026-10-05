import Link from "next/link";
import { requireUser } from "@/lib/auth";
import Form from "next/form";
import { historyPage, historyCursor } from "@/lib/history";
import { HistoryPagination } from "@/components/HistoryPagination";
import { AppHeader } from "@/components/AppHeader";
import { HistoryTable } from "@/components/HistoryTable";
export default async function History({
  searchParams,
}: {
  searchParams: Promise<{ before?: string }>;
}) {
  const user = await requireUser("STUDENT");
  const before = historyCursor((await searchParams).before);
  const { submissions, next } = await historyPage(user.id, before);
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
        <HistoryPagination
          base="/student/history"
          before={before}
          next={next}
        />
        <div className="panel mt-6">
          <h3>Start or continue another month</h3>
          <Form action="/student" className="filters mt-4">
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
          </Form>
        </div>
      </main>
    </>
  );
}
