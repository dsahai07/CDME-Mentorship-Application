"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { action } from "@/lib/action";
import { deliverPending } from "@/modules/notifications";
import * as service from "./service";
import { commentSchema, editSchema } from "./schema";
export async function addComment(input: unknown) {
  return action(async (actor) => {
    const row = await service.add(actor, commentSchema.parse(input));
    revalidatePath("/", "layout");
    after(deliverPending);
    return { id: row.id };
  });
}
export async function editComment(input: unknown) {
  return action(async (actor) => {
    const row = await service.edit(actor, editSchema.parse(input));
    revalidatePath("/", "layout");
    return { id: row.id };
  });
}
