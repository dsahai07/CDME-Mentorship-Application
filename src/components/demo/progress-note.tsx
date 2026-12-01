"use client";
import { useState } from "react";
import type { Goal } from "./data";
import { MAX_NOTE_PHOTOS, readPhotoFiles } from "@/lib/photos";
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
              setLoading(true);
              try {
                const added = await readPhotoFiles(
                  files,
                  photos.length,
                  MAX_NOTE_PHOTOS,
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
