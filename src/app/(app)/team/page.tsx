import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import * as periods from "@/modules/periods";
import { listMentees } from "@/modules/mentorship";
import { PageHeader } from "@/components/layout/page-header";
import { PeriodSelect } from "@/components/periods/period-select";
import { MenteeTable } from "@/components/team/mentee-table";
import { Pagination } from "@/components/reflections/history-timeline";
export default async function Team({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; page?: string }>;
}) {
  const actor = await requireUser();
  if (actor.role === "STUDENT") redirect("/dashboard");
  const query = await searchParams;
  const all = await periods.list(actor);
  const current = query.period
    ? all.find((p) => p.id === query.period)
    : await periods.getCurrent(actor);
  const page = Math.max(1, Number(query.page) || 1);
  const rows = current ? await listMentees(actor, current.id, page) : [];
  const visible = rows.slice(0, 30);
  return (
    <>
      <PageHeader
        eyebrow="GROWING TOGETHER"
        title="Your team. Their next chapter."
        description="See where your students are, and where a conversation could help."
      >
        <PeriodSelect periods={all} selected={current?.id} base="/team" query />
      </PageHeader>
      {current ? (
        <>
          <div className="summary-strip">
            <strong>
              {
                visible.filter((s) => s.reflections[0]?.status === "SUBMITTED")
                  .length
              }{" "}
              of {visible.length} submitted
            </strong>
            <span>
              {
                visible.filter(
                  (s) =>
                    s.reflections[0]?.status === "SUBMITTED" &&
                    s.reflections[0]?.reviewStatus === "NOT_REVIEWED",
                ).length
              }{" "}
              ready for review
            </span>
            <small>{current.label} · This page</small>
          </div>
          <MenteeTable students={visible} period={current} />
          <Pagination
            page={page}
            hasMore={rows.length > 30}
            base="/team"
            query={`period=${current.id}&`}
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
