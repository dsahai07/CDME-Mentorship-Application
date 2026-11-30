import {
  BriefcaseBusiness,
  CircleHelp,
  ArrowUpRight,
  Lightbulb,
} from "lucide-react";
export type QuadPrompt = {
  id: string;
  key: string;
  label: string;
  helpText: string | null;
};
export type QuadAnswer = {
  promptId: string;
  body: string;
  promptLabelSnapshot?: string;
};
const icons = [BriefcaseBusiness, CircleHelp, ArrowUpRight, Lightbulb];
export function QuadChart({
  prompts,
  answers,
  mode,
  onChange,
  comments,
  disabled = false,
  compact = false,
}: {
  prompts: QuadPrompt[];
  answers: QuadAnswer[];
  mode: "edit" | "readonly";
  onChange?: (id: string, value: string) => void;
  comments?: (promptId: string) => React.ReactNode;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`quad-grid ${compact ? "quad-grid-compact" : ""}`}>
      {prompts.map((prompt, index) => {
        const answer = answers.find((a) => a.promptId === prompt.id);
        const Icon = icons[index % icons.length];
        return (
          <section className={`quad-card tint-${index % 4}`} key={prompt.id}>
            <header className="quad-heading">
              <span className="quad-icon">
                <Icon size={20} />
              </span>
              <div>
                <span className="quad-kicker">
                  {
                    ["PROGRESS", "SUPPORT", "LOOKING AHEAD", "DISCOVERY"][
                      index % 4
                    ]
                  }
                </span>
                <h2>
                  <label
                    htmlFor={
                      mode === "edit" ? `answer-${prompt.id}` : undefined
                    }
                  >
                    {mode === "readonly"
                      ? answer?.promptLabelSnapshot || prompt.label
                      : prompt.label}
                  </label>
                </h2>
              </div>
              <span className="quad-number">
                {String(index + 1).padStart(2, "0")}
              </span>
            </header>
            {mode === "edit" ? (
              <>
                <textarea
                  disabled={disabled}
                  id={`answer-${prompt.id}`}
                  aria-describedby={`help-${prompt.id}`}
                  value={answer?.body || ""}
                  onChange={(e) => onChange?.(prompt.id, e.target.value)}
                  maxLength={10000}
                  placeholder={prompt.helpText || "Take a moment to reflect…"}
                />
                <div className="quad-meta">
                  <span id={`help-${prompt.id}`}>
                    {prompt.helpText || "A few thoughtful lines are enough."}
                  </span>
                  <span>
                    {(answer?.body.length || 0).toLocaleString()} / 10,000
                  </span>
                </div>
              </>
            ) : (
              <div className="quad-answer">
                {answer?.body || (
                  <span className="muted">No response for this question.</span>
                )}
              </div>
            )}
            {comments?.(prompt.id)}
          </section>
        );
      })}
    </div>
  );
}
