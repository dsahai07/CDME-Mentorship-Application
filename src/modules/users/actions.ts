"use server";
import { revalidatePath } from "next/cache";
import { action } from "@/lib/action";
import { save } from "./service";
import { userSchema } from "./schema";
export async function saveUser(input: unknown) {
  return action(async (actor) => {
    const row = await save(actor, userSchema.parse(input));
    revalidatePath("/", "layout");
    return { id: row.id };
  });
}
