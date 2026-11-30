import { canSeeManagerOnlyComments, type Actor } from "@/lib/policy";
import { AppError, Forbidden, NotFound } from "@/lib/errors";
import { get } from "@/modules/reflections";
import * as repo from "./repo";
import { commentSchema, editSchema } from "./schema";
export async function listForReflection(actor: Actor, id: string, page = 1) {
  const r = await get(actor, id);
  return repo.listComments(
    id,
    canSeeManagerOnlyComments(
      actor,
      r,
      r.student.mentors.map((a) => a.managerId),
    ),
    Math.max(1, page),
  );
}
export async function add(actor: Actor, input: unknown) {
  if (["MANAGEMENT_ADMIN", "RESEARCHER"].includes(actor.role))
    throw new Forbidden();
  const data = commentSchema.parse(input);
  const r = await get(actor, data.reflectionId);
  if (r.status !== "SUBMITTED")
    throw new AppError("Submit this reflection before starting a discussion.");
  if (
    data.visibility === "MANAGER_ONLY" &&
    !canSeeManagerOnlyComments(
      actor,
      r,
      r.student.mentors.map((a) => a.managerId),
    )
  )
    throw new Forbidden();
  if (data.promptId && !r.answers.some((a) => a.promptId === data.promptId))
    throw new AppError("This question does not belong to this reflection.");
  if (data.parentId) {
    const parent = await repo.getComment(data.parentId);
    if (
      !parent ||
      parent.deletedAt ||
      parent.parentId ||
      parent.reflectionId !== r.id ||
      parent.promptId !== data.promptId ||
      parent.visibility !== data.visibility
    )
      throw new AppError(
        "Replies must use the same question and visibility as their parent.",
      );
  }
  return repo.createComment({ ...data, authorId: actor.id }, [
    r.studentId,
    ...r.student.mentors.map((a) => a.managerId),
  ]);
}
export async function edit(actor: Actor, input: unknown) {
  if (["MANAGEMENT_ADMIN", "RESEARCHER"].includes(actor.role))
    throw new Forbidden();
  const data = editSchema.parse(input);
  const row = await repo.getComment(data.id);
  if (!row || row.deletedAt) throw new NotFound();
  const r = await get(actor, row.reflectionId);
  if (
    row.authorId !== actor.id ||
    (row.visibility === "MANAGER_ONLY" &&
      !canSeeManagerOnlyComments(
        actor,
        r,
        r.student.mentors.map((a) => a.managerId),
      ))
  )
    throw new Forbidden();
  return repo.editComment(row.id, actor.id, data.body);
}
