"use server";
import { revalidatePath, updateTag } from "next/cache";
import { action } from "@/lib/action";
import { save } from "./service";
import { promptSchema } from "./schema";
export async function savePrompt(input: unknown) {
  return action(async (actor) => {
    const row = await save(actor, promptSchema.parse(input));
    updateTag("prompts");
    revalidatePath("/", "layout");
    return { id: row.id };
  });
}
