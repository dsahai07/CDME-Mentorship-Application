import { db } from "@/lib/db";
import { audit } from "@/modules/audit";
export const listDivisions = () =>
  db.division.findMany({
    orderBy: { name: "asc" },
    include: {
      members: { include: { user: { select: { name: true, id: true } } } },
    },
    take: 200,
  });
export const saveDivision = (
  actorId: string,
  id: string | undefined,
  data: { name: string; description: string; isActive: boolean },
) =>
  db.$transaction(async (tx) => {
    const row = id
      ? await tx.division.update({ where: { id }, data })
      : await tx.division.create({ data });
    await audit(tx, actorId, "division.update", "Division", row.id);
    return row;
  });
export const member = (
  actorId: string,
  divisionId: string,
  userId: string,
  remove: boolean,
) =>
  db.$transaction(async (tx) => {
    if (remove)
      await tx.divisionMember.deleteMany({ where: { divisionId, userId } });
    else
      await tx.divisionMember.upsert({
        where: { userId_divisionId: { userId, divisionId } },
        create: { userId, divisionId, source: "MANUAL" },
        update: { source: "MANUAL" },
      });
    await audit(
      tx,
      actorId,
      remove ? "division.member-remove" : "division.member-add",
      "Division",
      divisionId,
      { userId },
    );
  });
