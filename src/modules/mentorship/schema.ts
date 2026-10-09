import { z } from "zod";
export const assignmentSchema = z
  .object({
    studentId: z.string().cuid(),
    managerId: z.string().cuid(),
    isPrimary: z.boolean().default(true),
  })
  .refine(
    (v) => v.studentId !== v.managerId,
    "A person cannot mentor themselves.",
  );
