"use server";
import { revalidatePath } from "next/cache";
import { action } from "@/lib/action";
import * as service from "./service";
import { z } from "zod";
export async function assignMentor(input: unknown) {
  return action(async (actor) => {
    const row = await service.assign(actor, input);
    revalidatePath("/", "layout");
    return { id: row.id };
  });
}
export async function endAssignment(id: string) {
  return action(async (actor) => {
    const row = await service.end(actor, z.string().cuid().parse(id));
    revalidatePath("/", "layout");
    return { id: row.id };
  });
}
