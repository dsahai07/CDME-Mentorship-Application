import { canManageAdmin, type Actor } from "@/lib/policy";
import { AppError, Forbidden } from "@/lib/errors";
import { assignmentSchema } from "./schema";
import * as repo from "./repo";
export async function listMentees(actor: Actor, periodId: string, page = 1) {
  if (!actor.isActive || !["MANAGER", "ADMIN"].includes(actor.role))
    throw new Forbidden();
  return repo.listTeam(
    actor.role === "ADMIN" ? null : actor.id,
    periodId,
    Math.max(1, page),
  );
}
export async function list(actor: Actor, studentId?: string) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  return repo.assignments(studentId);
}
export async function assign(actor: Actor, input: unknown) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  const d = assignmentSchema.parse(input);
  try {
    return await repo.assign(actor.id, d.studentId, d.managerId, d.isPrimary);
  } catch (e) {
    if (e instanceof Error && /^(Select|This manager)/.test(e.message))
      throw new AppError(e.message);
    throw e;
  }
}
export async function end(actor: Actor, id: string) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  return repo.end(actor.id, id);
}
