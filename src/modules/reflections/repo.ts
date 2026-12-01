import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
export const activeWhere = (now = new Date()) => ({
  startDate: { lte: now },
  OR: [{ endDate: null }, { endDate: { gt: now } }],
  manager: { isActive: true },
});
export function reflectionRepo(tx: Prisma.TransactionClient = db) {
  return {
    get: (id: string) =>
      tx.reflection.findUnique({
        relationLoadStrategy: "join",
        where: { id },
        include: {
          period: true,
          answers: {
            include: { prompt: true },
            orderBy: { prompt: { sortOrder: "asc" } },
          },
          attachments: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              name: true,
              mimeType: true,
              data: true,
              createdAt: true,
            },
          },
          student: {
            include: {
              mentors: { where: activeWhere(), select: { managerId: true } },
            },
          },
        },
      }),
    reviewEvent: async (
      reflectionId: string,
      reviewerId: string,
      reviewerRole: string,
      status: string,
    ) => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: reviewerId },
      });
      return tx.reflectionReview.create({
        data: {
          reflectionId,
          reviewerId,
          reviewerRole,
          reviewerName: user.name,
          status,
        },
      });
    },
    byPeriod: (studentId: string, periodId: string) =>
      tx.reflection.findUnique({
        where: { studentId_periodId: { studentId, periodId } },
        select: { id: true },
      }),
    period: (id: string) => tx.reviewPeriod.findUnique({ where: { id } }),
    prompts: () =>
      tx.prompt.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
    create: (
      studentId: string,
      periodId: string,
      prompts: { id: string; label: string }[],
    ) =>
      tx.reflection.upsert({
        where: { studentId_periodId: { studentId, periodId } },
        update: {},
        create: {
          studentId,
          periodId,
          answers: {
            create: prompts.map((p) => ({
              promptId: p.id,
              promptLabelSnapshot: p.label,
            })),
          },
        },
      }),
    update: (
      id: string,
      version: number,
      data: Prisma.ReflectionUncheckedUpdateManyInput,
    ) =>
      tx.reflection.updateMany({
        where: { id, version },
        data: { ...data, version: { increment: 1 } },
      }),
    answer: (
      reflectionId: string,
      promptId: string,
      body: string,
      label: string,
    ) =>
      tx.reflectionAnswer.upsert({
        where: { reflectionId_promptId: { reflectionId, promptId } },
        create: { reflectionId, promptId, body, promptLabelSnapshot: label },
        update: { body, promptLabelSnapshot: label },
      }),
    replaceAttachments: async (
      reflectionId: string,
      attachments: { id?: string; name: string; mimeType: string; data: string }[],
    ) => {
      await tx.reflectionAttachment.deleteMany({ where: { reflectionId } });
      if (!attachments.length) return;
      await tx.reflectionAttachment.createMany({
        data: attachments.map((a) => ({
          ...(a.id ? { id: a.id } : {}),
          reflectionId,
          name: a.name,
          mimeType: a.mimeType,
          data: a.data,
        })),
      });
    },
    notify: (data: Prisma.NotificationCreateManyInput[]) =>
      tx.notification.createMany({ data, skipDuplicates: true }),
    audit: (
      actorId: string,
      action: string,
      entityId: string,
      metadata: Prisma.InputJsonValue = {},
    ) =>
      tx.auditLog.create({
        data: { actorId, action, entityType: "Reflection", entityId, metadata },
      }),
    history: (
      studentId: string,
      page: number,
      year?: number,
      includePrivate = false,
    ) =>
      tx.reflection.findMany({
        relationLoadStrategy: "join",
        where: {
          studentId,
          ...(year
            ? {
                period: {
                  month: {
                    gte: new Date(`${year}-01-01T00:00:00Z`),
                    lt: new Date(`${year + 1}-01-01T00:00:00Z`),
                  },
                },
              }
            : {}),
        },
        include: {
          period: true,
          reviewer: { select: { name: true } },
          answers: {
            include: { prompt: true },
            orderBy: { prompt: { sortOrder: "asc" } },
          },
          attachments: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              name: true,
              mimeType: true,
              data: true,
              createdAt: true,
            },
          },
          comments: {
            where: {
              deletedAt: null,
              ...(!includePrivate ? { visibility: "SHARED" as const } : {}),
            },
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              body: true,
              visibility: true,
              createdAt: true,
              promptId: true,
              author: { select: { name: true, role: true } },
            },
          },
        },
        orderBy: { period: { month: "desc" } },
        skip: (page - 1) * 12,
        take: 13,
      }),
    student: (id: string) =>
      tx.user.findUnique({
        where: { id },
        include: {
          mentors: { where: activeWhere(), select: { managerId: true } },
          divisions: { include: { division: true } },
        },
      }),
  };
}
export const transaction = <T>(
  run: (repo: ReturnType<typeof reflectionRepo>) => Promise<T>,
) => db.$transaction((tx) => run(reflectionRepo(tx)), { timeout: 15000 });
