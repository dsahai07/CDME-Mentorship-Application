/* eslint-disable @next/next/no-img-element -- Private inline reflection images must not pass through the public image optimizer. */
"use client";

import { useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import {
  MAX_QUAD_PHOTOS,
  readPhotoFiles,
  type PhotoAttachment,
} from "@/lib/photos";

export function QuadAttachmentsGallery({
  photos,
  editable = false,
  onRemove,
  title = "Attached images",
}: {
  photos: PhotoAttachment[];
  editable?: boolean;
  onRemove?: (id: string) => void;
  title?: string;
}) {
  const [selected, setSelected] = useState<PhotoAttachment | null>(null);
  if (!photos.length) return null;

  return (
    <div className="quad-attachments-gallery">
      {title && <p className="quad-attachments-heading">{title} ({photos.length})</p>}
      <div className="quad-photo-grid">
        {photos.map((p) => (
          <div className="quad-photo-item" key={p.id}>
            <button
              type="button"
              className="quad-photo-thumb"
              onClick={() => setSelected(p)}
              aria-label={`Enlarge ${p.name}`}
            >
              <img src={p.data} alt={p.name} />
            </button>
            <div className="quad-photo-caption">
              <span title={p.name}>{p.name}</span>
              {editable && onRemove && (
                <button
                  type="button"
                  className="quad-photo-remove"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => onRemove(p.id)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {selected && (
        <dialog
          className="quad-lightbox"
          aria-label={`Image preview: ${selected.name}`}
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onCancel={() => setSelected(null)}
        >
          <button
            autoFocus
            type="button"
            className="button"
            onClick={() => setSelected(null)}
          >
            Close image
          </button>
          <img src={selected.data} alt={selected.name} />
        </dialog>
      )}
    </div>
  );
}

export function QuadAttachmentsField({
  photos,
  editable,
  disabled = false,
  onChange,
}: {
  photos: PhotoAttachment[];
  editable: boolean;
  disabled?: boolean;
  onChange: (next: PhotoAttachment[]) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!editable) {
    if (!photos.length) return null;
    return (
      <section className="quad-attachments-card" aria-label="Attached images">
        <QuadAttachmentsGallery photos={photos} />
      </section>
    );
  }

  return (
    <section className="quad-attachments-card" aria-label="Quad chart images">
      <div className="quad-attachments-header">
        <div>
          <span className="quad-kicker">OPTIONAL EVIDENCE</span>
          <h3>Supporting images</h3>
          <p className="muted small">
            Up to {MAX_QUAD_PHOTOS} PNG, JPEG, or WebP images (500 KB each).
          </p>
        </div>
        <label className="quad-upload-label">
          <ImagePlus size={16} aria-hidden="true" />
          <span>Attach images</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            disabled={disabled || loading || photos.length >= MAX_QUAD_PHOTOS}
            onChange={async (e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (!files.length) return;
              setError("");
              setLoading(true);
              try {
                const added = await readPhotoFiles(
                  files,
                  photos.length,
                  MAX_QUAD_PHOTOS,
                );
                onChange([...photos, ...added]);
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Unable to attach image.",
                );
              } finally {
                setLoading(false);
              }
            }}
          />
        </label>
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <QuadAttachmentsGallery
        photos={photos}
        editable
        title={photos.length ? "Preview" : ""}
        onRemove={(id) => onChange(photos.filter((p) => p.id !== id))}
      />
    </section>
  );
}
