import { z } from "zod";
import { AppError } from "./errors";

export const MAX_PHOTO_BYTES = 500_000;
export const MAX_QUAD_PHOTOS = 5;
export const MAX_NOTE_PHOTOS = 3;

export const photoSchema = z.object({
  id: z.string().max(120),
  name: z.string().min(1).max(200),
  data: z
    .string()
    .max(700_000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/),
});

export type PhotoAttachment = z.infer<typeof photoSchema>;

export function photoMimeType(data: string): string {
  if (data.startsWith("data:image/png;")) return "image/png";
  if (data.startsWith("data:image/jpeg;")) return "image/jpeg";
  if (data.startsWith("data:image/webp;")) return "image/webp";
  throw new AppError("Use a valid PNG, JPEG, or WebP image up to 500 KB.");
}

export function validatePhotoDataUrl(data: string) {
  const comma = data.indexOf(",");
  if (comma < 0)
    throw new AppError("Use a valid PNG, JPEG, or WebP image up to 500 KB.");
  const bytes = Buffer.from(data.slice(comma + 1), "base64");
  const valid = data.startsWith("data:image/png;")
    ? bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : data.startsWith("data:image/jpeg;")
      ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : data.startsWith("data:image/webp;") &&
        bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP";
  if (!valid || bytes.length > MAX_PHOTO_BYTES)
    throw new AppError("Use a valid PNG, JPEG, or WebP image up to 500 KB.");
}

export async function readPhotoFiles(
  files: File[],
  existingCount: number,
  maxPhotos: number,
): Promise<PhotoAttachment[]> {
  if (files.length + existingCount > maxPhotos) {
    throw new Error(`Attach up to ${maxPhotos} images.`);
  }
  return Promise.all(
    files.map(async (file) => {
      if (
        !/^image\/(png|jpeg|webp)$/.test(file.type) ||
        file.size > MAX_PHOTO_BYTES
      ) {
        throw new Error("Use PNG, JPEG, or WebP images up to 500 KB each.");
      }
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () =>
          reject(new Error("This image could not be read."));
        reader.readAsDataURL(file);
      });
      return photoSchema.parse({
        id: crypto.randomUUID(),
        name: file.name || "attachment.png",
        data,
      });
    }),
  );
}
