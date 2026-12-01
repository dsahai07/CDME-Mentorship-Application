import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import * as periods from "@/modules/periods";
import {
  getTeamDirectory,
  type TeamFilterStatus,
  type TeamSort,
} from "@/modules/mentorship";
import { PageHeader } from "@/components/layout/page-header";
import { PeriodSelect } from "@/components/periods/period-select";
import { TeamExplorer } from "@/components/team/team-explorer";
export default async function Team({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string;
    page?: string;
    q?: string;
    division?: string;
    status?: string;
    sort?: string;
  }>;
}) {
  const actor = await requireUser();
  if (!["MANAGER", "ADMIN"].includes(actor.role)) redirect("/dashboard");
  const query = await searchParams;
  const all = await periods.list(actor);
  const current = query.period
    ? all.find((p) => p.id === query.period)
    : await periods.getCurrent(actor);
  const page = Math.max(1, Number(query.page) || 1);
  const directory = current
    ? await getTeamDirectory(actor, current.id, {
        q: query.q,
        divisionId: query.division,
        status: (query.status as TeamFilterStatus) || "all",
        sort: (query.sort as TeamSort) || "priority",
        page,
        pageSize: 25,
      })
    : null;
  return (
    <>
      <PageHeader
        eyebrow="GROWING TOGETHER"
        title="Your team. Their next chapter."
        description="Search, filter by status or team, and jump straight to students waiting for feedback."
      >
        <PeriodSelect periods={all} selected={current?.id} base="/team" query />
      </PageHeader>
      {current && directory ? (
        <>
          <div className="summary-strip">
            <strong>
              {directory.counts.submitted} of {directory.counts.all} submitted
            </strong>
            <span>{directory.counts.needsReview} ready for review</span>
            {directory.counts.followUp > 0 && (
              <span>{directory.counts.followUp} follow-up</span>
            )}
            <small>{current.label} · All assigned students</small>
          </div>
          <TeamExplorer
            basePath="/team"
            period={current}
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
      ) : (
        <div className="empty-state">
          <h2>No review period selected.</h2>
          <p>Select a review period above.</p>
        </div>
      )}
    </>
  );
}
