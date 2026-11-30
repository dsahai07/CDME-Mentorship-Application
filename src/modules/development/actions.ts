"use server";
import { action } from "@/lib/action";
import { saveDevelopment } from "./service";
export async function save(studentId: string, version: number, data: unknown) {
  return action((actor) => saveDevelopment(actor, studentId, version, data));
}
