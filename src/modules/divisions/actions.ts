"use server";
import { revalidatePath } from "next/cache";
import { action } from "@/lib/action";
import * as service from "./service";
export async function saveDivision(input: unknown) {
  return action(async (actor) => {
    const row = await service.save(actor, input);
    revalidatePath("/admin/divisions");
    return { id: row.id };
  });
}
export async function saveMember(input: unknown) {
  return action(async (actor) => {
    await service.member(actor, input);
    revalidatePath("/admin/divisions");
    return null;
  });
}
