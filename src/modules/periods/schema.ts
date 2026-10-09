import { z } from "zod";
export const periodSchema = z.object({
  id: z.string().cuid().optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  opensAt: z.string().min(1),
  dueAt: z.string().min(1),
  statusOverride: z.enum(["AUTO", "UPCOMING", "OPEN", "CLOSED"]),
});
