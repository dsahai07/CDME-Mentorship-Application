"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { savePreferences } from "@/modules/notifications/actions";
export function PreferencesForm({
  initial,
}: {
  initial: {
    emailReminders: boolean;
    emailReviews: boolean;
    emailComments: boolean;
  };
}) {
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await savePreferences(value);
          if (!r.ok) toast.error(r.error);
          else toast.success("Preferences saved");
        });
      }}
    >
      {(
        [
          {
            key: "emailReminders",
            title: "Monthly reminders",
            description:
              "A nudge when a period opens or a deadline is approaching.",
          },
          {
            key: "emailReviews",
            title: "Reflection & review updates",
            description:
              "Know when a reflection is submitted, reviewed, or flagged for follow-up.",
          },
          {
            key: "emailComments",
            title: "New comments",
            description:
              "Keep up with the conversation around your reflections.",
          },
        ] as const
      ).map((p) => (
        <label className="preference-row" key={p.key}>
          <span>
            <strong>{p.title}</strong>
            <small>{p.description}</small>
          </span>
          <input
            type="checkbox"
            checked={value[p.key]}
            onChange={(e) => setValue({ ...value, [p.key]: e.target.checked })}
          />
        </label>
      ))}
      <button className="button" disabled={pending}>
        Save preferences
      </button>
    </form>
  );
}
