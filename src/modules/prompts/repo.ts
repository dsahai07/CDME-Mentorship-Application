import { db } from "@/lib/db";
import { audit } from "@/modules/audit";
export const allPrompts = () =>
  db.prompt.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
export const savePrompt = (
  actorId: string,
  id: string | undefined,
  data: {
    key: string;
    label: string;
    helpText: string;
    sortOrder: number;
    isActive: boolean;
  },
) =>
  db.$transaction(async (tx) => {
    const row = id
      ? await tx.prompt.update({
          where: { id },
          data: {
            label: data.label,
            helpText: data.helpText,
            sortOrder: data.sortOrder,
            isActive: data.isActive,
          },
        })
      : await tx.prompt.create({ data });
    await audit(tx, actorId, "prompt.edit", "Prompt", row.id, data);
    return row;
  });
