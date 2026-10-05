import { z } from "zod";
import { db } from "./db";
import { AppError, type Actor } from "./policy";
const schema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  email: z
    .email()
    .max(254)
    .transform((s) => s.toLowerCase()),
  role: z.enum(["STUDENT", "MANAGER", "ADMIN"]),
  jobTitle: z.string().trim().max(200),
  photoUrl: z
    .union([
      z.literal(""),
      z
        .url()
        .refine((s) => s.startsWith("https://"), "Photo URL must use HTTPS."),
    ])
    .transform((s) => s || null),
  managerId: z
    .string()
    .nullable()
    .transform((s) => s || null),
});
export async function saveUser(actor: Actor, input: unknown) {
  if (actor.role !== "ADMIN") throw new AppError("Access denied.", 403);
  const { id, ...data } = schema.parse(input);
  return db.$transaction(async (tx) => {
    const existing = id
      ? await tx.user.findUnique({
          where: { id },
          include: {
            _count: {
              select: { students: true, submissions: true, comments: true },
            },
          },
        })
      : null;
    if (id && !existing) throw new AppError("User not found.", 404);
    if (data.role !== "STUDENT") data.managerId = null;
    if (data.managerId) {
      const manager = await tx.user.findUnique({
        where: { id: data.managerId },
      });
      if (!manager || manager.role !== "MANAGER" || data.managerId === id)
        throw new AppError("Choose a valid manager.");
    }
    if (existing && existing.role !== data.role) {
      if (existing._count.students)
        throw new AppError(
          "Reassign this manager’s students before changing their role.",
        );
      if (existing._count.submissions || existing._count.comments)
        throw new AppError(
          "This user has chart or feedback history. Preserve their role to retain access to that history.",
        );
      if (
        existing.role === "ADMIN" &&
        (await tx.user.count({ where: { role: "ADMIN" } })) <= 1
      )
        throw new AppError("At least one administrator is required.");
    }
    return id
      ? tx.user.update({ where: { id }, data })
      : tx.user.create({ data });
  });
}
