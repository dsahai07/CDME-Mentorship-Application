import { db } from "@/lib/db";
import { audit } from "@/modules/audit";
const active = () => ({
  startDate: { lte: new Date() },
  OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
});
export const listTeam = (
  managerId: string | null,
  periodId: string,
  page: number,
) =>
  db.user.findMany({
    relationLoadStrategy: "join",
    where: {
      role: "STUDENT",
      isActive: true,
      ...(managerId ? { mentors: { some: { managerId, ...active() } } } : {}),
    },
    include: {
      reflections: {
        where: { periodId },
        select: {
          id: true,
          status: true,
          reviewStatus: true,
          submittedAt: true,
          updatedAt: true,
        },
      },
      divisions: { include: { division: true } },
    },
    orderBy: { name: "asc" },
    skip: (page - 1) * 30,
    take: 31,
  });

export const listTeamDirectory = async (
  managerId: string | null,
  periodId: string,
) => {
  const [period, students] = await Promise.all([
    db.reviewPeriod.findUnique({
      where: { id: periodId },
      select: { id: true, label: true, dueAt: true },
    }),
    db.user.findMany({
      relationLoadStrategy: "join",
      where: {
        role: "STUDENT",
        isActive: true,
        ...(managerId ? { mentors: { some: { managerId, ...active() } } } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        jobTitle: true,
        divisions: {
          include: {
            division: { select: { id: true, name: true } },
          },
        },
        mentors: {
          where: active(),
          select: {
            manager: { select: { id: true, name: true } },
          },
        },
        reflections: {
          where: { periodId },
          select: {
            id: true,
            status: true,
            reviewStatus: true,
            submittedAt: true,
            reviewedAt: true,
            updatedAt: true,
            reviewer: { select: { name: true } },
            _count: {
              select: {
                comments: { where: { deletedAt: null } },
              },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);
  return { period, students };
};
export const assignments = (studentId?: string) =>
  db.mentorAssignment.findMany({
    where: studentId ? { studentId } : {},
    include: {
      student: { select: { id: true, name: true } },
      manager: { select: { id: true, name: true } },
    },
    orderBy: { startDate: "desc" },
    take: 100,
  });
export const getAssignment = (id: string) =>
  db.mentorAssignment.findUnique({ where: { id } });
export const assign = (
  actorId: string,
  studentId: string,
  managerId: string,
  isPrimary: boolean,
) =>
  db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${studentId}))`;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${studentId}, ${managerId}) ORDER BY id FOR UPDATE`;
    const users = await tx.user.findMany({
      where: { id: { in: [studentId, managerId] }, isActive: true },
    });
    if (
      users.find((u) => u.id === studentId)?.role !== "STUDENT" ||
      !users.some((u) => u.id === managerId && u.role !== "STUDENT")
    )
      throw new Error("Select an active student and manager.");
    const now = new Date();
    if (isPrimary)
      await tx.mentorAssignment.updateMany({
        where: { studentId, isPrimary: true, ...active() },
        data: { endDate: now },
      });
    const duplicate = await tx.mentorAssignment.findFirst({
      where: { studentId, managerId, ...active() },
    });
    if (duplicate)
      throw new Error("This manager is already assigned to the student.");
    const row = await tx.mentorAssignment.create({
      data: {
        studentId,
        managerId,
        isPrimary,
        startDate: now,
        source: "MANUAL",
      },
    });
    await audit(tx, actorId, "assignment.assign", "MentorAssignment", row.id, {
      studentId,
      managerId,
      isPrimary,
    });
    return row;
  });
export const end = (actorId: string, id: string) =>
  db.$transaction(async (tx) => {
    const previous = await tx.mentorAssignment.findUniqueOrThrow({ where: { id } });
    if (previous.endDate && previous.endDate <= new Date()) return previous;
    const row = await tx.mentorAssignment.update({
      where: { id },
      data: { endDate: new Date() },
    });
    await audit(tx, actorId, "assignment.end", "MentorAssignment", id);
    return row;
  });
