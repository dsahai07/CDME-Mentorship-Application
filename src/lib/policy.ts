import type { Role } from "@prisma/client";
export type Actor = { id: string; role: Role };
export function canReadStudent(
  actor: Actor,
  student: { id: string; managerId: string | null },
) {
  return actor.role === "STUDENT"
    ? actor.id === student.id
    : actor.role === "MANAGER" && student.managerId === actor.id;
}
export function canManageStudent(
  actor: Actor,
  student: { managerId: string | null },
) {
  return actor.role === "MANAGER" && student.managerId === actor.id;
}
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
