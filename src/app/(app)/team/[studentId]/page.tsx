import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { studentProfile, listForStudent } from "@/modules/reflections";
import { PageHeader } from "@/components/layout/page-header";
import {
  HistoryTimeline,
  Pagination,
} from "@/components/reflections/history-timeline";
export default async function Student({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const actor = await requireUser();
  const { studentId } = await params;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [user, history] = await Promise.all([
    studentProfile(actor, studentId),
    listForStudent(actor, studentId, page),
  ]).catch((error) => {
    if (error instanceof AppError) notFound();
    throw error;
  });
  return (
    <>
      <Link className="back-link" href="/team">
        ← My team
      </Link>
      <PageHeader
        eyebrow="STUDENT PROFILE"
        title={user.name}
        description={`${user.jobTitle || "Student"} · ${user.divisions.map((d) => d.division.name).join(", ") || "CDME"}`}
      />
      <HistoryTimeline items={history.slice(0, 12)} studentId={studentId} />
      <Pagination
        page={page}
        hasMore={history.length > 12}
        base={`/team/${studentId}`}
      />
    </>
  );
}
