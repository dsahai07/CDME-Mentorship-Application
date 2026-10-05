import type { PrismaClient } from "@prisma/client";
import { db } from "./db";
import {
  AppError,
  canReadStudent,
  canManageStudent,
  type Actor,
} from "./policy";
import { draftSchema, submitSchema } from "./validation";
export async function studentForRead(actor: Actor, id: string, client = db) {
  const student = await client.user.findUnique({ where: { id } });
  if (!student || student.role !== "STUDENT" || !canReadStudent(actor, student))
    throw new AppError("Student not found.", 404);
  return student;
}
export async function submissionForRead(actor: Actor, id: string) {
  const submission = await db.quadChartSubmission.findUnique({
    where: { id },
    include: {
      student: true,
      comments: { include: { manager: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!submission || !canReadStudent(actor, submission.student))
    throw new AppError("Submission not found.", 404);
  return submission;
}
export async function saveSubmission(
  actor: Actor,
  input: unknown,
  submit: boolean,
  client: PrismaClient = db,
) {
  if (actor.role !== "STUDENT")
    throw new AppError("Only students can submit charts.", 403);
  const data = (submit ? submitSchema : draftSchema).parse(input);
  return client.$transaction(async (tx) => {
    const existing = await tx.quadChartSubmission.findUnique({
      where: { studentId_month: { studentId: actor.id, month: data.month } },
    });
    const values = {
      ...data,
      ...(submit
        ? { status: "SUBMITTED" as const, submittedAt: new Date() }
        : {}),
    };
    if (!existing)
      return tx.quadChartSubmission.create({
        data: { ...values, studentId: actor.id },
      });
    const result = await tx.quadChartSubmission.updateMany({
      where: { id: existing.id, status: "DRAFT" },
      data: values,
    });
    if (!result.count)
      throw new AppError(
        "This month is already submitted. Ask your manager to reopen it.",
        409,
      );
    return tx.quadChartSubmission.findUniqueOrThrow({
      where: { id: existing.id },
    });
  });
}
export async function managerAction(
  actor: Actor,
  id: string,
  action: "comment" | "review" | "reopen",
  body?: string,
) {
  return db.$transaction(async (tx) => {
    const submission = await tx.quadChartSubmission.findUnique({
      where: { id },
      include: { student: true },
    });
    if (!submission || !canManageStudent(actor, submission.student))
      throw new AppError("Submission not found.", 404);
    if (submission.status === "DRAFT")
      throw new AppError("This chart is still a draft.", 409);
    if (action === "comment")
      return tx.managerComment.create({
        data: { submissionId: id, managerId: actor.id, body: body! },
      });
    if (action === "review" && submission.status !== "SUBMITTED")
      throw new AppError("Only submitted charts can be reviewed.", 409);
    return tx.quadChartSubmission.update({
      where: { id },
      data: { status: action === "review" ? "REVIEWED" : "DRAFT" },
    });
  });
}
