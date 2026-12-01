import {
  canEditReflection,
  canViewReflection,
  canReview,
  canReopen,
  type Actor,
} from "@/lib/policy";
import { AppError, Conflict, Forbidden, NotFound } from "@/lib/errors";
import { periodStatus } from "@/lib/dates";
import { photoMimeType, validatePhotoDataUrl } from "@/lib/photos";
import { reflectionRepo, transaction } from "./repo";
import { reviewSchema, saveSchema } from "./schema";
export async function get(actor: Actor, id: string) {
  const row = await reflectionRepo().get(id);
  if (
    !row ||
    !canViewReflection(
      actor,
      row,
      row.student.mentors.map((a) => a.managerId),
    )
  )
    throw new NotFound();
  return row;
}
export async function getForReview(
  actor: Actor,
  studentId: string,
  periodId: string,
) {
  await studentProfile(actor, studentId);
  const row = await reflectionRepo().byPeriod(studentId, periodId);
  return row ? get(actor, row.id) : null;
}
export async function getOrCreateDraft(actor: Actor, periodId: string) {
  if (!actor.isActive || !["STUDENT", "MANAGER", "ADMIN"].includes(actor.role))
    throw new Forbidden();
  return transaction(async (repo) => {
    const period = await repo.period(periodId);
    if (!period) throw new NotFound();
    const existing = await repo.byPeriod(actor.id, periodId);
    if (existing) return repo.get(existing.id);
    if (periodStatus(period) !== "OPEN") return null;
    const draft = await repo.create(actor.id, periodId, await repo.prompts());
    return repo.get(draft.id);
  });
}
export async function saveDraft(actor: Actor, input: unknown, submit = false) {
  const data = saveSchema.parse(input);
  return transaction(async (repo) => {
    const row = await repo.get(data.reflectionId);
    if (!row) throw new NotFound();
    if (!canEditReflection(actor, row, row.period))
      throw new Forbidden(
        "This reflection is read-only. Ask your reviewing manager to reopen it.",
      );
    if (row.version !== data.version)
      throw new Conflict(
        "This reflection changed in another tab. Reload before saving; copy any unsaved text first.",
      );
    const prompts = await repo.prompts();
    if (data.answers.some((a) => !prompts.some((p) => p.id === a.promptId)))
      throw new AppError("The prompts have changed. Reload before saving.");
    if (data.attachments) {
      if (
        new Set(data.attachments.map((a) => a.id)).size !==
        data.attachments.length
      )
        throw new AppError("Duplicate attachment IDs are not allowed.");
      data.attachments.forEach((a) => validatePhotoDataUrl(a.data));
    }
    const merged = new Map(row.answers.map((a) => [a.promptId, a.body]));
    data.answers.forEach((a) => merged.set(a.promptId, a.body));
    if (submit) {
      const values = prompts.map((p) => merged.get(p.id)?.trim() || "");
      if (!values.some(Boolean))
        throw new AppError("Answer at least one question before submitting.");
      if (process.env.ALL_PROMPTS_REQUIRED === "true" && values.some((v) => !v))
        throw new AppError("Please answer every question before submitting.");
    }
    const updated = await repo.update(
      row.id,
      data.version,
      submit
        ? {
            status: "SUBMITTED",
            submittedAt: new Date(),
            ...(!row.originalSubmission
              ? {
                  originalSubmission: prompts.map((p) => ({
                    label: p.label,
                    key: p.key,
                    body: merged.get(p.id) || "",
                  })),
                }
              : {}),
            studentTitleSnapshot: row.student.jobTitle || "",
            reviewStatus: "NOT_REVIEWED",
            reviewedById: null,
            reviewedAt: null,
          }
        : {},
    );
    if (!updated.count)
      throw new Conflict("This reflection just changed. Reload before saving.");
    for (const answer of data.answers)
      await repo.answer(
        row.id,
        answer.promptId,
        answer.body,
        prompts.find((p) => p.id === answer.promptId)!.label,
      );
    if (data.attachments !== undefined) {
      await repo.replaceAttachments(
        row.id,
        data.attachments.map((a) => ({
          id: a.id,
          name: a.name,
          mimeType: photoMimeType(a.data),
          data: a.data,
        })),
      );
    }
    if (submit) {
      for (const prompt of prompts)
        await repo.answer(
          row.id,
          prompt.id,
          merged.get(prompt.id) || "",
          prompt.label,
        );
      await repo.audit(actor.id, "reflection.submit", row.id);
      await repo.notify(
        row.student.mentors.map((a) => ({
          userId: a.managerId,
          type: "REFLECTION_SUBMITTED",
          reflectionId: row.id,
          periodId: row.periodId,
          title: `${row.student.name} submitted a reflection`,
          body: `${row.period.label} is ready for your review.`,
          dedupeKey: `submit:${row.id}:${row.version + 1}:${a.managerId}`,
        })),
      );
    }
    return {
      id: row.id,
      version: data.version + 1,
      status: submit ? "SUBMITTED" : row.status,
    };
  });
}
export const submit = (actor: Actor, input: unknown) =>
  saveDraft(actor, input, true);
export async function createBackfill(
  actor: Actor,
  studentId: string,
  periodId: string,
) {
  if (!actor.isActive || actor.role !== "ADMIN") throw new Forbidden();
  const student = await studentProfile(actor, studentId);
  if (student.role !== "STUDENT")
    throw new AppError("Choose a student for backfill.");
  return transaction(async (repo) => {
    if (!(await repo.period(periodId))) throw new NotFound();
    const row = await repo.create(studentId, periodId, await repo.prompts());
    await repo.audit(actor.id, "reflection.backfill", row.id);
    return { id: row.id };
  });
}
export async function setReviewStatus(actor: Actor, input: unknown) {
  const data = reviewSchema.parse(input);
  return transaction(async (repo) => {
    const row = await repo.get(data.reflectionId);
    if (!row) throw new NotFound();
    const ids = row.student.mentors.map((a) => a.managerId);
    if (
      !(data.status === "REOPEN"
        ? canReopen(actor, row, ids)
        : canReview(actor, row, ids))
    )
      throw new Forbidden();
    if (
      data.status === "REOPEN" &&
      periodStatus(row.period) !== "OPEN" &&
      actor.role !== "ADMIN"
    )
      throw new AppError(
        "An administrator must extend or reopen the period first.",
      );
    const count = await repo.update(
      row.id,
      row.version,
      data.status === "REOPEN"
        ? {
            status: "DRAFT",
            reviewStatus: "NOT_REVIEWED",
            reviewedById: null,
            reviewedAt: null,
          }
        : {
            reviewStatus: data.status,
            reviewedById: actor.id,
            reviewedAt: new Date(),
          },
    );
    if (!count.count)
      throw new Conflict("The reflection changed. Reload and try again.");
    if (data.status !== "REOPEN")
      await repo.reviewEvent(row.id, actor.id, actor.role, data.status);
    await repo.audit(
      actor.id,
      data.status === "REOPEN" ? "reflection.reopen" : "reflection.review",
      row.id,
      { status: data.status },
    );
    await repo.notify([
      {
        userId: row.studentId,
        type:
          data.status === "FOLLOW_UP" ? "FOLLOW_UP_FLAGGED" : "REVIEW_POSTED",
        reflectionId: row.id,
        periodId: row.periodId,
        title:
          data.status === "REOPEN"
            ? "Your reflection was reopened"
            : data.status === "FOLLOW_UP"
              ? "Let’s talk about your reflection"
              : "Your reflection has been reviewed",
        body: row.period.label,
      },
    ]);
    return { id: row.id };
  });
}
export async function studentProfile(actor: Actor, studentId: string) {
  const user = await reflectionRepo().student(studentId);
  if (
    !user ||
    !canViewReflection(
      actor,
      { studentId },
      user.mentors.map((a) => a.managerId),
    )
  )
    throw new NotFound();
  return user;
}
export async function listMine(actor: Actor, page = 1, year?: number) {
  if (!actor.isActive || !["STUDENT", "MANAGER", "ADMIN"].includes(actor.role))
    throw new Forbidden();
  return reflectionRepo().history(actor.id, Math.max(1, page), year, false);
}
export async function listForStudent(
  actor: Actor,
  studentId: string,
  page = 1,
  year?: number,
) {
  await studentProfile(actor, studentId);
  return reflectionRepo().history(
    studentId,
    Math.max(1, page),
    year,
    ["MANAGER", "ADMIN"].includes(actor.role),
  );
}
