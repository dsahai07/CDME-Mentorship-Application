"use client";
import { useRouter } from "next/navigation";
export function PeriodSelect({
  periods,
  selected,
  base = "/reflections",
  query = false,
}: {
  periods: { id: string; label: string }[];
  selected?: string;
  base?: string;
  query?: boolean;
}) {
  const router = useRouter();
  return (
    <label className="period-control">
      <span className="sr-only">Review period</span>
      <select
        aria-label="Review period"
        value={selected || ""}
      onChange={(e) => {
        const href = query ? `${base}?period=${e.target.value}` : `${base}/${e.target.value}`;
        if (window.dispatchEvent(new CustomEvent("cdme:navigate", { cancelable: true, detail: { href } }))) router.push(href);
      }}
      >
        {periods.map((p) => (
          <option value={p.id} key={p.id}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );
}
