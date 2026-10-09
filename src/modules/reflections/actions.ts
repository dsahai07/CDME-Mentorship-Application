"use server";
import { revalidatePath } from "next/cache";
import { action } from "@/lib/action";
import { saveSchema, reviewSchema } from "./schema";
import * as service from "./service";
import { after } from "next/server";
import { deliverPending } from "@/modules/notifications";
import { z } from "zod";
export async function saveReflection(input: unknown, submit = false) {
  return action(async (actor) => {
    const data = await service.saveDraft(
      actor,
      saveSchema.parse(input),
      submit,
    );
    if (submit) {
      revalidatePath("/", "layout");
      after(deliverPending);
    }
    return data;
  });
}
export async function reviewReflection(input: unknown) {
  return action(async (actor) => {
    const data = await service.setReviewStatus(
      actor,
      reviewSchema.parse(input),
    );
    revalidatePath("/", "layout");
    after(deliverPending);
    return data;
  });
}
export async function createBackfill(studentId: string, periodId: string) {
  return action(async (actor) => {
    const result = await service.createBackfill(
      actor,
      z.string().cuid().parse(studentId),
      z.string().cuid().parse(periodId),
    );
    revalidatePath("/", "layout");
    return result;
  });
}
