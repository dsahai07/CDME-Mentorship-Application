import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { listMine } from "@/modules/reflections";
import { PageHeader } from "@/components/layout/page-header";
import {
  HistoryTimeline,
  Pagination,
} from "@/components/reflections/history-timeline";
export default async function History({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; page?: string }>;
}) {
  const user = await requireUser();
  if (!["STUDENT", "MANAGER", "ADMIN"].includes(user.role))
    redirect("/historical-data");
  const query = await searchParams;
  const page = Math.max(1, Number(query.page) || 1),
    year = /^\d{4}$/.test(query.year || "") ? Number(query.year) : undefined;
  const rows = await listMine(user, page, year);
  return (
    <>
      <PageHeader
        eyebrow="YOUR PROGRESS, OVER TIME"
        title="Every month tells a story."
        description="Revisit your reflections and see just how far you’ve come."
      >
        <form className="year-filter">
          <label htmlFor="year" className="sr-only">
            Filter by year
          </label>
          <input
            id="year"
            name="year"
            type="number"
            placeholder="All years"
            min="2000"
            max="2100"
            defaultValue={year}
          />
          <button className="button secondary small-button">Filter</button>
        </form>
      </PageHeader>
      <HistoryTimeline items={rows.slice(0, 12)} />
      <Pagination
        page={page}
        hasMore={rows.length > 12}
        base="/reflections/history"
        query={year ? `year=${year}&` : ""}
      />
    </>
  );
}
