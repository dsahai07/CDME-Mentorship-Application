import { db } from "@/lib/db";
import { audit } from "@/modules/audit";
import type { Prisma } from "@prisma/client";
export const getPeriod = (id: string) =>
  db.reviewPeriod.findUnique({ where: { id } });
export const allPeriods = () =>
  db.reviewPeriod.findMany({ orderBy: { month: "desc" }, take: 120 });
export const byMonth = (month: Date) =>
  db.reviewPeriod.findUnique({ where: { month } });
export const savePeriod = (
  actorId: string,
  id: string | undefined,
  data: Prisma.ReviewPeriodUncheckedCreateInput,
) =>
  db.$transaction(async (tx) => {
    const row = id
      ? await tx.reviewPeriod.update({ where: { id }, data })
      : await tx.reviewPeriod.create({ data });
    await audit(tx, actorId, "period.override", "ReviewPeriod", row.id, {
      statusOverride: row.statusOverride,
      dueAt: row.dueAt.toISOString(),
    });
    return row;
  });
