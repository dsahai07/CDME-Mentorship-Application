"use client";
import { monthLabel } from "@/lib/months";
import { memo } from 'react';
export const MonthSelect = memo(function MonthSelect({
  months,
  value,
  onChange,
  disabled,
}: {
  months: string[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="month-control">
      <label htmlFor="month">Submitting for:</label>
      <select
        id="month"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {months.map((month) => (
          <option key={month} value={month}>
            {monthLabel(month)}
          </option>
        ))}
      </select>
    </div>
  );
});
