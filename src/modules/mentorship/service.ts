import { canManageAdmin, type Actor } from "@/lib/policy";
import { AppError, Forbidden } from "@/lib/errors";
import { assignmentSchema } from "./schema";
import * as repo from "./repo";

export type TeamFilterStatus =
  | "all"
  | "needs_review"
  | "follow_up"
  | "reviewed"
  | "submitted"
  | "draft"
  | "not_started"
  | "late";

export type TeamSort =
  | "priority"
  | "name_asc"
  | "name_desc"
  | "submitted_desc"
  | "submitted_asc";

export type TeamDirectoryOptions = {
  q?: string;
  divisionId?: string;
  status?: TeamFilterStatus;
  sort?: TeamSort;
  page?: number;
  pageSize?: number;
};

export async function listMentees(actor: Actor, periodId: string, page = 1) {
  if (!actor.isActive || !["MANAGER", "ADMIN"].includes(actor.role))
    throw new Forbidden();
  return repo.listTeam(
    actor.role === "ADMIN" ? null : actor.id,
    periodId,
    Math.max(1, page),
  );
}

function priorityRank(
  r:
    | { status: string; reviewStatus: string }
    | undefined,
) {
  if (!r) return 3;
  if (r.status === "SUBMITTED" && r.reviewStatus === "NOT_REVIEWED") return 0;
  if (r.status === "SUBMITTED" && r.reviewStatus === "FOLLOW_UP") return 1;
  if (r.status === "DRAFT") return 2;
  return 4;
}

export async function getTeamDirectory(
  actor: Actor,
  periodId: string,
  options: TeamDirectoryOptions = {},
) {
  if (!actor.isActive || !["MANAGER", "ADMIN"].includes(actor.role))
    throw new Forbidden();
  const { period, students } = await repo.listTeamDirectory(
    actor.role === "ADMIN" ? null : actor.id,
    periodId,
  );
  const q = (options.q ?? "").trim().toLowerCase();
  const divisionId = options.divisionId ?? "";
  const status = options.status ?? "all";
  const sort = options.sort ?? "priority";
  const pageSize = Math.min(50, Math.max(10, options.pageSize ?? 25));

  const divisionsMap = new Map<string, { id: string; name: string; count: number }>();
  const counts = {
    all: students.length,
    submitted: 0,
    needsReview: 0,
    followUp: 0,
    reviewed: 0,
    draft: 0,
    notStarted: 0,
    late: 0,
  };

  for (const s of students) {
    for (const d of s.divisions) {
      const prev = divisionsMap.get(d.division.id);
      divisionsMap.set(d.division.id, {
        id: d.division.id,
        name: d.division.name,
        count: (prev?.count ?? 0) + 1,
      });
    }
    const r = s.reflections[0];
    if (!r) counts.notStarted++;
    else if (r.status === "DRAFT") counts.draft++;
    else if (r.status === "SUBMITTED") {
      counts.submitted++;
      if (r.reviewStatus === "NOT_REVIEWED") counts.needsReview++;
      else if (r.reviewStatus === "FOLLOW_UP") counts.followUp++;
      else if (r.reviewStatus === "REVIEWED") counts.reviewed++;
      if (period && r.submittedAt && r.submittedAt > period.dueAt)
        counts.late++;
    }
  }

  const divisions = [...divisionsMap.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const priorityQueue = students
    .filter((s) => {
      const r = s.reflections[0];
      return (
        r?.status === "SUBMITTED" &&
        (r.reviewStatus === "NOT_REVIEWED" || r.reviewStatus === "FOLLOW_UP")
      );
    })
    .sort((a, b) => {
      const ra = a.reflections[0]!;
      const rb = b.reflections[0]!;
      const rankDiff = priorityRank(ra) - priorityRank(rb);
      if (rankDiff !== 0) return rankDiff;
      return (ra.submittedAt?.getTime() ?? 0) - (rb.submittedAt?.getTime() ?? 0);
    })
    .slice(0, 6);

  const filtered = students.filter((s) => {
    if (divisionId && !s.divisions.some((d) => d.division.id === divisionId))
      return false;
    if (q) {
      const haystack = [
        s.name,
        s.email,
        s.jobTitle ?? "",
        ...s.divisions.map((d) => d.division.name),
        ...s.mentors.map((m) => m.manager.name),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    const r = s.reflections[0];
    if (status === "needs_review")
      return r?.status === "SUBMITTED" && r.reviewStatus === "NOT_REVIEWED";
    if (status === "follow_up")
      return r?.status === "SUBMITTED" && r.reviewStatus === "FOLLOW_UP";
    if (status === "reviewed")
      return r?.status === "SUBMITTED" && r.reviewStatus === "REVIEWED";
    if (status === "submitted") return r?.status === "SUBMITTED";
    if (status === "draft") return r?.status === "DRAFT";
    if (status === "not_started") return !r;
    if (status === "late")
      return Boolean(period && r?.submittedAt && r.submittedAt > period.dueAt);
    return true;
  });

  filtered.sort((a, b) => {
    const ra = a.reflections[0];
    const rb = b.reflections[0];
    if (sort === "name_asc") return a.name.localeCompare(b.name);
    if (sort === "name_desc") return b.name.localeCompare(a.name);
    if (sort === "submitted_desc")
      return (
        (rb?.submittedAt?.getTime() ?? -1) - (ra?.submittedAt?.getTime() ?? -1) ||
        a.name.localeCompare(b.name)
      );
    if (sort === "submitted_asc")
      return (
        (ra?.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER) -
          (rb?.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER) ||
        a.name.localeCompare(b.name)
      );
    const rankDiff = priorityRank(ra) - priorityRank(rb);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name);
  });

  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const page = Math.min(totalPages, Math.max(1, options.page ?? 1));
  const items = filtered.slice((page - 1) * pageSize, page * pageSize);

  return {
    period,
    counts,
    divisions,
    priorityQueue,
    items,
    totalFiltered,
    page,
    pageSize,
    totalPages,
  };
}
export async function list(actor: Actor, studentId?: string) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  return repo.assignments(studentId);
}
export async function assign(actor: Actor, input: unknown) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  const d = assignmentSchema.parse(input);
  try {
    return await repo.assign(actor.id, d.studentId, d.managerId, d.isPrimary);
  } catch (e) {
    if (e instanceof Error && /^(Select|This manager)/.test(e.message))
      throw new AppError(e.message);
    throw e;
  }
}
export async function end(actor: Actor, id: string) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  return repo.end(actor.id, id);
}
