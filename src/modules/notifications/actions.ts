"use server";
import { revalidatePath } from "next/cache";
import { action } from "@/lib/action";
import * as service from "./service";
export async function markNotificationRead(id?: string) {
  return action(async (actor) => {
    const data = await service.markRead(actor, id);
    revalidatePath("/", "layout");
    return data;
  });
}
export async function savePreferences(input: unknown) {
  return action(async (actor) => {
    const data = await service.savePreferences(actor, input);
    revalidatePath("/settings");
    return data;
  });
}
