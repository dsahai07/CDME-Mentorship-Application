"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Info } from "lucide-react";
import { ratingLevels } from "./data";

export function CompetencyInfoButton({
  name,
  description,
}: {
  name: string;
  description: string;
}) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;
  const tipId = useId();
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinned(false);
        setHovered(false);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPinned(false);
        setHovered(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [open]);

  return (
    <span
      className="prism-info-wrap"
      ref={wrapRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        className="prism-info-btn"
        aria-label={`About ${name}`}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={() => {
          if (pinned) {
            setPinned(false);
            setHovered(false);
          } else {
            setPinned(true);
          }
        }}
      >
        <Info size={14} aria-hidden="true" />
      </button>
      {open && (
        <span id={tipId} role="tooltip" className="prism-info-popover">
          <strong>{name}</strong>
          <span>{description}</span>
        </span>
      )}
    </span>
  );
}

export function SingleCriterionRating({
  name,
  description,
  value,
  onChange,
  disabled = false,
}: {
  name: string;
  description: string;
  value: number | null;
  onChange: (next: number) => void;
  disabled?: boolean;
}) {
  const groupId = useId();
  return (
    <div className="prism-criterion-card">
      <div className="prism-criterion-head">
        <span id={groupId} className="prism-criterion-title">
          {name}
        </span>
        <CompetencyInfoButton name={name} description={description} />
      </div>
      <div
        className="prism-segmented-bar"
        role="radiogroup"
        aria-labelledby={groupId}
      >
        {ratingLevels.map((lvl) => {
          const active = value === lvl.value;
          return (
            <button
              key={lvl.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              className={`prism-segment ${active ? "selected" : ""}`}
              onClick={() => onChange(lvl.value)}
            >
              {lvl.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
