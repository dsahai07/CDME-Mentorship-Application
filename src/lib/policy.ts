import type { Role } from "@prisma/client";
import { periodStatus } from "./dates";
export type Actor = { id: string; role: Role; isActive: boolean };
type Reflection = {
  studentId: string;
  status: string;
  reviewStatus: string;
  reviewedById?: string | null;
};
export function canManageAdmin(actor: Actor) {
  return actor.isActive && actor.role === "ADMIN";
}
export function canViewReflection(
  actor: Actor,
  reflection: Pick<Reflection, "studentId">,
  activeMentorIds: string[],
) {
  return (
    actor.isActive &&
    (actor.role === "ADMIN" ||
      actor.role === "MANAGEMENT_ADMIN" ||
      (actor.role === "STUDENT" && actor.id === reflection.studentId) ||
      (actor.role === "MANAGER" && activeMentorIds.includes(actor.id)))
  );
}
export function canEditReflection(
  actor: Actor,
  reflection: Reflection,
  period: { opensAt: Date; dueAt: Date; statusOverride?: string | null },
  now = new Date(),
) {
  return (
    actor.isActive &&
    (actor.role === "ADMIN" ||
      (actor.role === "STUDENT" &&
        actor.id === reflection.studentId &&
        periodStatus(period, now) === "OPEN" &&
        reflection.reviewStatus === "NOT_REVIEWED"))
  );
}
export function canReview(
  actor: Actor,
  reflection: Reflection,
  activeMentorIds: string[],
) {
  return (
    actor.isActive &&
    reflection.studentId !== actor.id &&
    reflection.status === "SUBMITTED" &&
    (actor.role === "ADMIN" ||
      (actor.role === "MANAGER" && activeMentorIds.includes(actor.id)))
  );
}
export function canReopen(
  actor: Actor,
  reflection: Reflection,
  activeMentorIds: string[],
) {
  return (
    reflection.status === "SUBMITTED" &&
    (canManageAdmin(actor) ||
      (canReview(actor, reflection, activeMentorIds) &&
        (!reflection.reviewedById || reflection.reviewedById === actor.id)))
  );
}
export function canSeeManagerOnlyComments(
  actor: Actor,
  reflection: Pick<Reflection, "studentId">,
  activeMentorIds: string[],
) {
  return (
    actor.isActive &&
    actor.id !== reflection.studentId &&
    (actor.role === "ADMIN" ||
      (actor.role === "MANAGER" && activeMentorIds.includes(actor.id)))
  );
}
export function activeAssignment(
  assignment: { startDate: Date; endDate: Date | null },
  now = new Date(),
) {
  return (
    assignment.startDate <= now &&
    (!assignment.endDate || assignment.endDate > now)
  );
}
