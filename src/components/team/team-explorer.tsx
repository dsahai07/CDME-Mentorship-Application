"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock3, Filter, Search, X } from "lucide-react";
import { MenteeTable } from "./mentee-table";
import { Badge } from "@/components/ui/badge";
import { dateLabel } from "@/lib/dates";
import type { TeamFilterStatus, TeamSort } from "@/modules/mentorship";

type DirectoryStudent = {
  id: string;
  name: string;
  jobTitle: string | null;
  divisions: { division: { id: string; name: string } }[];
  mentors: { manager: { id: string; name: string } }[];
  reflections: {
    id: string;
    status: string;
    reviewStatus: string;
    submittedAt: Date | null;
    reviewer: { name: string } | null;
    _count: { comments: number };
  }[];
};

export function TeamExplorer({
  basePath,
  period,
  counts,
  divisions,
  priorityQueue,
  students,
  totalFiltered,
  page,
  pageSize,
  totalPages,
  filters,
  showPriorityQueue = true,
}: {
  basePath: string;
  period: { id: string; label: string; dueAt: Date };
  counts: {
    all: number;
    submitted: number;
    needsReview: number;
    followUp: number;
    reviewed: number;
    draft: number;
    notStarted: number;
    late: number;
  };
  divisions: { id: string; name: string; count: number }[];
  priorityQueue: DirectoryStudent[];
  students: DirectoryStudent[];
  totalFiltered: number;
  page: number;
  pageSize: number;
  totalPages: number;
  filters: {
    q: string;
    divisionId: string;
    status: TeamFilterStatus;
    sort: TeamSort;
  };
  showPriorityQueue?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.q);
  const [syncedQ, setSyncedQ] = useState(filters.q);
  if (filters.q !== syncedQ) {
    setSyncedQ(filters.q);
    setSearch(filters.q);
  }

  function buildHref(
    overrides: Partial<{
      q: string;
      division: string;
      status: TeamFilterStatus;
      sort: TeamSort;
      page: number;
    }>,
  ) {
    const params = new URLSearchParams();
    params.set("period", period.id);
    const nextQ = overrides.q !== undefined ? overrides.q : search;
    const nextDiv =
      overrides.division !== undefined ? overrides.division : filters.divisionId;
    const nextStatus =
      overrides.status !== undefined ? overrides.status : filters.status;
    const nextSort = overrides.sort !== undefined ? overrides.sort : filters.sort;
    const nextPage = overrides.page !== undefined ? overrides.page : 1;

    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextDiv) params.set("division", nextDiv);
    if (nextStatus && nextStatus !== "all") params.set("status", nextStatus);
    if (nextSort && nextSort !== "priority") params.set("sort", nextSort);
    if (nextPage > 1) params.set("page", String(nextPage));
    return `${basePath}?${params.toString()}`;
  }

  function navigate(
    overrides: Partial<{
      q: string;
      division: string;
      status: TeamFilterStatus;
      sort: TeamSort;
      page: number;
    }>,
  ) {
    router.push(buildHref(overrides));
  }

  const hasActiveFilters =
    Boolean(filters.q.trim()) ||
    Boolean(filters.divisionId) ||
    filters.status !== "all";

  const statusTabs: {
    id: TeamFilterStatus;
    label: string;
    count: number;
    highlight?: boolean;
  }[] = [
    { id: "all", label: "All students", count: counts.all },
    {
      id: "needs_review",
      label: "Needs review",
      count: counts.needsReview,
      highlight: counts.needsReview > 0,
    },
    { id: "follow_up", label: "Follow-up", count: counts.followUp },
    { id: "reviewed", label: "Reviewed", count: counts.reviewed },
    { id: "draft", label: "Draft", count: counts.draft },
    { id: "not_started", label: "Not started", count: counts.notStarted },
    ...(counts.late > 0
      ? [{ id: "late" as const, label: "Late", count: counts.late }]
      : []),
  ];

  const startRow = totalFiltered ? (page - 1) * pageSize + 1 : 0;
  const endRow = Math.min(totalFiltered, page * pageSize);

  return (
    <div className="team-explorer">
      {showPriorityQueue && !hasActiveFilters && priorityQueue.length > 0 && (
        <section className="priority-queue card" aria-label="Ready for review">
          <div className="priority-queue-head">
            <div>
              <span className="eyebrow">READY FOR YOUR COMMENTS</span>
              <h2>
                {counts.needsReview + counts.followUp}{" "}
                {counts.needsReview + counts.followUp === 1
                  ? "student awaiting review"
                  : "students awaiting review"}
              </h2>
            </div>
            <Link
              className="text-link"
              href={buildHref({ status: "needs_review", page: 1 })}
            >
              Filter to unreviewed <ArrowRight size={15} />
            </Link>
          </div>
          <div className="priority-cards">
            {priorityQueue.map((s) => {
              const r = s.reflections[0]!;
              return (
                <Link
                  key={s.id}
                  href={`/team/${s.id}/${period.id}`}
                  className="priority-card"
                >
                  <div className="priority-card-top">
                    <strong>{s.name}</strong>
                    <Badge status={r.reviewStatus} />
                  </div>
                  <small className="muted">
                    {s.divisions.map((d) => d.division.name).join(", ") ||
                      s.jobTitle ||
                      "Student"}
                  </small>
                  <div className="priority-card-bottom">
                    <span>
                      <Clock3 size={12} />
                      {r.submittedAt
                        ? `Submitted ${dateLabel(r.submittedAt, "MMM d")}`
                        : "Submitted"}
                    </span>
                    <span className="text-link">
                      Review <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="filter-panel card">
        <div
          className="status-tabs"
          role="tablist"
          aria-label="Filter students by status"
        >
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filters.status === tab.id}
              className={`status-tab ${filters.status === tab.id ? "active" : ""} ${tab.highlight ? "attention" : ""}`}
              onClick={() => navigate({ status: tab.id, page: 1 })}
            >
              <span>{tab.label}</span>
              <b>{tab.count}</b>
            </button>
          ))}
        </div>

        <form
          className="team-filter-bar"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ q: search, page: 1 });
          }}
        >
          <label className="search-field">
            <span className="sr-only">Search students</span>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search students"
              placeholder="Search by name, role, email, or team…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          {divisions.length > 0 && (
            <label className="filter-select">
              <span className="sr-only">Filter by team</span>
              <Filter size={14} aria-hidden="true" />
              <select
                aria-label="Filter by team"
                value={filters.divisionId}
                onChange={(e) =>
                  navigate({ division: e.target.value, page: 1 })
                }
              >
                <option value="">All teams ({counts.all})</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.count})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="filter-select">
            <span className="sr-only">Sort students</span>
            <select
              aria-label="Sort students"
              value={filters.sort}
              onChange={(e) =>
                navigate({ sort: e.target.value as TeamSort, page: 1 })
              }
            >
              <option value="priority">Needs attention first</option>
              <option value="name_asc">Name (A–Z)</option>
              <option value="name_desc">Name (Z–A)</option>
              <option value="submitted_desc">Recently submitted</option>
              <option value="submitted_asc">Oldest submitted</option>
            </select>
          </label>

          <button type="submit" className="button secondary small-button">
            Search
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              className="button ghost small-button"
              onClick={() => {
                setSearch("");
                navigate({
                  q: "",
                  division: "",
                  status: "all",
                  page: 1,
                });
              }}
            >
              <X size={14} />
              Clear
            </button>
          )}
        </form>

        <div className="filter-meta">
          <span>
            Showing{" "}
            <strong>
              {startRow}–{endRow}
            </strong>{" "}
            of <strong>{totalFiltered}</strong>{" "}
            {totalFiltered === 1 ? "student" : "students"}
            {totalFiltered !== counts.all && ` (filtered from ${counts.all})`}
          </span>
          <span className="small muted">{period.label}</span>
        </div>
      </div>

      <MenteeTable
        students={students}
        period={period}
        emptyTitle={
          hasActiveFilters
            ? "No students match these filters."
            : "No students assigned yet."
        }
        emptyBody={
          hasActiveFilters
            ? "Try clearing your search or choosing a different status tab."
            : "An administrator can connect you with your mentees."
        }
      />

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="pagination">
          {page > 1 ? (
            <Link
              className="button secondary small-button"
              href={buildHref({ page: page - 1 })}
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="small muted">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              className="button secondary small-button"
              href={buildHref({ page: page + 1 })}
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
