"use client";
import { useId, useRef, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";
export type FormField = {
  key: string;
  label: string;
  type?:
    | "text"
    | "email"
    | "number"
    | "month"
    | "datetime-local"
    | "textarea"
    | "select";
  options?: { value: string; label: string }[];
  required?: boolean;
  disabled?: boolean;
  help?: string;
};
export function EntityDialog({
  title,
  buttonLabel,
  fields,
  initial = {},
  action,
  booleanKeys = ["isActive", "isPrimary", "remove"],
}: {
  title: string;
  buttonLabel?: string;
  fields: FormField[];
  initial?: Record<string, string>;
  action: (data: unknown) => Promise<ActionResult>;
  booleanKeys?: string[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const formId = useId();
  const [pending, start] = useTransition();
  const { register, handleSubmit, reset } = useForm<Record<string, string>>({
    resolver: zodResolver(z.record(z.string(), z.string())),
    defaultValues: initial,
  });
  const submit = (event: React.FormEvent<HTMLFormElement>) =>
    handleSubmit((values) =>
      start(async () => {
        const payload: Record<string, unknown> = { ...initial, ...values };
        booleanKeys.forEach((key) => {
          if (key in payload) payload[key] = payload[key] === "true";
        });
        const result = await action(payload);
        if (!result.ok) toast.error(result.error);
        else {
          toast.success("Changes saved");
          dialog.current?.close();
          reset(initial);
        }
      }),
    )(event);
  return (
    <>
      <button
        className={`button ${buttonLabel ? "" : "secondary small-button"}`}
        onClick={() => dialog.current?.showModal()}
      >
        {buttonLabel && <Plus size={16} />}
        {buttonLabel || "Edit"}
      </button>
      <dialog ref={dialog} className="modal" aria-label={title}>
        <div className="modal-heading">
          <h2>{title}</h2>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="form-fields">
            {fields.map((field) => (
              <div key={field.key}>
                <label htmlFor={`${formId}-${field.key}`}><span>{field.label}</span></label>
                {field.type === "select" ? (
                  <select
                    id={`${formId}-${field.key}`}
                    {...register(field.key)}
                    required={field.required}
                    disabled={field.disabled}
                  >
                    {field.options?.map((o) => (
                      <option value={o.value} key={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === "textarea" ? (
                  <textarea
                    id={`${formId}-${field.key}`}
                    {...register(field.key)}
                    required={field.required}
                    rows={3}
                  />
                ) : (
                  <input
                    id={`${formId}-${field.key}`}
                    {...register(field.key)}
                    type={field.type || "text"}
                    required={field.required}
                    readOnly={field.disabled}
                  />
                )}
                {field.help && <small className="muted">{field.help}</small>}
              </div>
            ))}
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="button secondary"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button className="button" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
export function ActionButton({
  label,
  action,
  secondary = true,
}: {
  label: string;
  action: () => Promise<ActionResult>;
  secondary?: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      className={`button small-button ${secondary ? "secondary" : ""}`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await action();
          if (!r.ok) toast.error(r.error);
          else toast.success("Updated");
        })
      }
    >
      {label}
    </button>
  );
}
