import { db } from "@/lib/db";
import type { Prisma, Role } from "@prisma/client";
export const findUser = (id: string) => db.user.findUnique({ where: { id } });
export const findIdentity = (oid: string, email: string) =>
  db.user.findFirst({
    where: { OR: [{ entraOid: oid }, { email }] },
    orderBy: { entraOid: "asc" },
  });
export async function matchIdentity(oid: string, email: string) {
  return (
    (await db.user.findUnique({ where: { entraOid: oid } })) ??
    (await db.user.findUnique({ where: { email } }))
  );
}
export const createUser = (data: Prisma.UserCreateInput) =>
  db.user.create({ data });
export const updateIdentity = (id: string, data: Prisma.UserUpdateInput) =>
  db.user.update({ where: { id }, data });
export const devUsers = () =>
  db.user.findMany({
    where: { isActive: true },
    select: { id: true, name: true, role: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
export const listUsers = (page = 1) =>
  db.user.findMany({
    relationLoadStrategy: "join",
    orderBy: { name: "asc" },
    skip: (page - 1) * 30,
    take: 31,
    include: { divisions: { include: { division: true } } },
  });
export const userOptions = () =>
  db.user.findMany({
    where: { isActive: true },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
    take: 1000,
  });
export async function saveUser(
  id: string | undefined,
  data: {
    email: string;
    name: string;
    jobTitle: string;
    role: Role;
    isActive: boolean;
  },
  actorId: string,
) {
  return db.$transaction(async (tx) => {
    // Serialize privilege changes, including concurrent last-admin demotions.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(812347)`;
    if (id)
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
    const old = id ? await tx.user.findUniqueOrThrow({ where: { id } }) : null;
    if (
      old?.role === "ADMIN" &&
      old.isActive &&
      (data.role !== "ADMIN" || !data.isActive) &&
      (await tx.user.count({ where: { role: "ADMIN", isActive: true } })) <= 1
    )
      throw new Error("Keep at least one active administrator.");
    if (
      old &&
      (!["MANAGER", "ADMIN"].includes(data.role) || !data.isActive) &&
      (await tx.mentorAssignment.count({
        where: {
          managerId: old.id,
          OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
        },
      }))
    )
      throw new Error(
        "End or reassign this manager’s active assignments first.",
      );
    if (
      old &&
      data.role !== "STUDENT" &&
      (await tx.mentorAssignment.count({
        where: {
          studentId: old.id,
          OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
        },
      }))
    )
      throw new Error(
        "End this student’s active assignments before changing their role.",
      );
    const user = id
      ? await tx.user.update({
          where: { id },
          data: { ...data, jobTitleSource: "MANUAL" },
        })
      : await tx.user.create({ data: { ...data, jobTitleSource: "MANUAL" } });
    await tx.auditLog.create({
      data: {
        actorId,
        action: old?.role !== user.role ? "user.role-change" : "user.update",
        entityType: "User",
        entityId: user.id,
        metadata: {
          previousRole: old?.role,
          role: user.role,
          isActive: user.isActive,
        },
      },
    });
    return user;
  });
}
