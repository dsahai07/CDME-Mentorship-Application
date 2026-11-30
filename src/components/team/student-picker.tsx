"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function StudentPicker({
  students,
  selectedId,
  basePath,
}: {
  students: { id: string; name: string; division: string }[];
  selectedId?: string;
  basePath: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [team, setTeam] = useState("");
  const teams = [
    ...new Set(students.flatMap((s) => s.division.split(" · "))),
  ].filter(Boolean);
  const matches = students.filter((s) => {
    const okTeam = !team || s.division.split(" · ").includes(team);
    const q = query.trim().toLowerCase();
    const okQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.division.toLowerCase().includes(q);
    return okTeam && okQuery;
  });

  return (
    <form
      className="student-picker-bar"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const id = String(form.get("student") || "");
        if (id) router.push(`${basePath}?student=${encodeURIComponent(id)}`);
      }}
    >
      {teams.length > 1 && (
        <label>
          Team
          <select
            aria-label="Filter by team"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
          >
            <option value="">All teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      )}
      {students.length > 5 && (
        <label>
          Filter student
          <input
            type="search"
            aria-label="Filter student list"
            placeholder="Type name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      )}
      <label>
        Student
        <select
          name="student"
          aria-label="Student"
          defaultValue={selectedId}
          key={`${team}-${query}-${selectedId}`}
        >
          {(matches.length ? matches : students).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.division ? ` (${s.division})` : ""}
            </option>
          ))}
        </select>
      </label>
      <button className="button">Open student</button>
    </form>
  );
}
