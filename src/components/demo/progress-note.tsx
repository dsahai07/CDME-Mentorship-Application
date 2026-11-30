"use client";
import { useState } from "react";
import type { Goal } from "./data";
import { photoSchema } from "./data";
import { Photos, ProgressHistory } from "./history";

export function ProgressNote({
  goal,
  onSave,
}: {
  goal: Goal;
  onSave: (note: NonNullable<Goal["progressNotes"]>[number]) => void;
}) {
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<
    NonNullable<Goal["progressNotes"]>[number]["photos"]
  >([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <>
      <ProgressHistory goal={goal} />
      <form
        className="prism-note-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() && !photos.length) return;
          onSave({
            id: crypto.randomUUID(),
            at: new Date().toISOString(),
            text: text.trim(),
            photos,
          });
          setText("");
          setPhotos([]);
        }}
      >
        <label className="prism-field">
          New progress note
          <textarea
            maxLength={3000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What changed since your last check-in?"
          />
        </label>
        <label className="prism-field">
          Attach photos
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            disabled={loading}
            onChange={async (e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              setError("");
              if (files.length + photos.length > 3) {
                setError("Attach up to three photos per note.");
                return;
              }
              setLoading(true);
              try {
                const added = await Promise.all(
                  files.map(async (file) => {
                    if (
                      !/^image\/(png|jpeg|webp)$/.test(file.type) ||
                      file.size > 500000
                    )
                      throw new Error(
                        "Use PNG, JPEG, or WebP images up to 500 KB each.",
                      );
                    const data = await new Promise<string>(
                      (resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(String(reader.result));
                        reader.onerror = () =>
                          reject(new Error("This image could not be read."));
                        reader.readAsDataURL(file);
                      },
                    );
                    return photoSchema.parse({
                      id: crypto.randomUUID(),
                      name: file.name,
                      data,
                    });
                  }),
                );
                setPhotos((previous) => [...previous, ...added]);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Unable to attach photo.",
                );
              } finally {
                setLoading(false);
              }
            }}
          />
        </label>
        <small>Up to 3 images, 500 KB each. PNG, JPEG, or WebP.</small>
        <Photos photos={photos} />
        {photos.map((p) => (
          <button
            type="button"
            className="button secondary"
            key={p.id}
            onClick={() =>
              setPhotos(photos.filter((photo) => photo.id !== p.id))
            }
          >
            Remove {p.name}
          </button>
        ))}
        {error && <p role="alert">{error}</p>}
        <button
          className="button"
          disabled={loading || (!text.trim() && !photos.length)}
        >
          Save progress note
        </button>
      </form>
    </>
  );
}
