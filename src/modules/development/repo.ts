import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { activeWhere } from "@/modules/reflections/repo";
export const developmentRepo = (tx: Prisma.TransactionClient = db) => ({
  actor: (id: string) => tx.user.findUnique({ where: { id } }),
  students: (
    where: Prisma.UserWhereInput,
    privateComments: boolean,
    includeAttachments = true,
  ) =>
    tx.user.findMany({
      where: { AND: [{ role: "STUDENT" }, where] },
      orderBy: { name: "asc" },
      include: {
        development: true,
        divisions: { include: { division: true } },
        mentors: { where: activeWhere(), include: { manager: true } },
        reflections: {
          include: {
            period: true,
            answers: {
              include: { prompt: true },
              orderBy: { prompt: { sortOrder: "asc" } },
            },
            ...(includeAttachments
              ? {
                  attachments: {
                    orderBy: { createdAt: "asc" as const },
                    select: { id: true, name: true, data: true },
                  },
                }
              : {}),
            reviewer: true,
            reviewEvents: { orderBy: { createdAt: "asc" } },
            comments: {
              where: {
                deletedAt: null,
                ...(!privateComments ? { visibility: "SHARED" as const } : {}),
              },
              include: { author: true },
              orderBy: { createdAt: "asc" },
            },
          },
        },
      },
    }),
  periods: () =>
    tx.reviewPeriod.findMany({
      where: { opensAt: { lte: new Date() } },
      orderBy: { month: "asc" },
    }),
  get: (studentId: string) =>
    tx.studentDevelopment.findUnique({ where: { studentId } }),
  lock: (studentId: string) =>
    tx.$queryRaw`SELECT id FROM "User" WHERE id = ${studentId} FOR UPDATE`,
  save: (studentId: string, data: Prisma.InputJsonValue, version: number) =>
    tx.studentDevelopment.upsert({
      where: { studentId },
      create: { studentId, data, version: 1 },
      update: { data, version: version + 1 },
    }),
  audit: (actorId: string, studentId: string) =>
    tx.auditLog.create({
      data: {
        actorId,
        action: "development.update",
        entityType: "StudentDevelopment",
        entityId: studentId,
      },
    }),
});
export const developmentTransaction = <T>(
  run: (repo: ReturnType<typeof developmentRepo>) => Promise<T>,
) => db.$transaction((tx) => run(developmentRepo(tx)), { timeout: 15000 });
