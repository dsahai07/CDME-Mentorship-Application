import { fields, type Answers } from "@/lib/fields";
import { LEARNED_REQUIRED, MAX_ANSWER_LENGTH } from "@/lib/config";
import { useId } from "react";
export function QuadBox({
  index,
  value,
  onChange,
  readOnly = false,
}: {
  index: number;
  value: string;
  onChange?: (key: keyof Answers, value: string) => void;
  readOnly?: boolean;
}) {
  const field = fields[index];
  const id = useId();
  return (
    <section className="quad-box">
      <label
        className="quad-label"
        htmlFor={readOnly ? undefined : id}
        id={`${id}-label`}
      >
        <span className="quad-number" aria-hidden>
          {String(index + 1).padStart(2, "0")}
        </span>
        {field.label}
      </label>
      {readOnly ? (
        <div className="quad-answer" aria-labelledby={`${id}-label`}>
          {value || <span className="muted">No response provided.</span>}
        </div>
      ) : (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange?.(field.key, e.target.value)}
          placeholder={field.placeholder}
          maxLength={MAX_ANSWER_LENGTH}
          required={index < 3 || LEARNED_REQUIRED}
        />
      )}
    </section>
  );
}
export function QuadGrid({ answers }: { answers: Answers }) {
  return (
    <div className="quad-grid">
      {fields.map((field, index) => (
        <QuadBox
          key={field.key}
          index={index}
          value={answers[field.key]}
          readOnly
        />
      ))}
    </div>
  );
}
