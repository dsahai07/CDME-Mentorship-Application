"use server";
import { revalidatePath, updateTag } from "next/cache";
import { action } from "@/lib/action";
import { save } from "./service";
import { periodSchema } from "./schema";
export async function savePeriod(input: unknown) {
  return action(async (actor) => {
    const row = await save(actor, periodSchema.parse(input));
    updateTag("periods");
    revalidatePath("/", "layout");
    return { id: row.id };
  });
}
