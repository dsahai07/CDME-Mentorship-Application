import { db } from "@/lib/db";
import { audit } from "@/modules/audit";
import type { Prisma } from "@prisma/client";
export const listComments = (
  reflectionId: string,
  privateVisible: boolean,
  page: number,
) =>
  db.comment.findMany({
    relationLoadStrategy: "join",
    where: {
      reflectionId,
      deletedAt: null,
      ...(privateVisible ? {} : { visibility: "SHARED" }),
    },
    select: {
      id: true,
      body: true,
      promptId: true,
      parentId: true,
      authorId: true,
      visibility: true,
      createdAt: true,
      editedAt: true,
      author: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
    skip: (page - 1) * 50,
    take: 51,
  });
export const getComment = (id: string) =>
  db.comment.findUnique({ where: { id } });
export const createComment = (
  data: Prisma.CommentUncheckedCreateInput,
  recipients: string[],
) =>
  db.$transaction(async (tx) => {
    const row = await tx.comment.create({ data });
    await audit(tx, data.authorId, "comment.add", "Comment", row.id, {
      visibility: row.visibility,
    });
    if (row.visibility === "SHARED")
      await tx.notification.createMany({
        data: [...new Set(recipients)]
          .filter((id) => id !== row.authorId)
          .map((userId) => ({
            userId,
            type: "COMMENT_ADDED",
            reflectionId: row.reflectionId,
            title: "New feedback on a reflection",
            body: "Open the reflection to join the conversation.",
            dedupeKey: `comment:${row.id}:${userId}`,
          })),
      });
    return row;
  });
export const editComment = (id: string, actorId: string, body: string | null) =>
  db.$transaction(async (tx) => {
    const row = await tx.comment.update({
      where: { id },
      data:
        body === null
          ? { deletedAt: new Date() }
          : { body, editedAt: new Date() },
    });
    await audit(
      tx,
      actorId,
      body === null ? "comment.remove" : "comment.edit",
      "Comment",
      id,
    );
    return row;
  });
