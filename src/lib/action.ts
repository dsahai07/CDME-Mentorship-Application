import { AppError } from "./errors";
import { ZodError } from "zod";
import { getCurrentUser } from "./auth";
import type { User } from "@prisma/client";
export type ActionResult<T = unknown> =
  { ok: true; data: T } | { ok: false; error: string };
export async function action<T>(
  run: (actor: User) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const actor = await getCurrentUser();
    if (!actor) throw new AppError("Please sign in again.", 401);
    return { ok: true, data: await run(actor) };
  } catch (error) {
    if (error instanceof ZodError)
      return {
        ok: false,
        error: error.issues[0]?.message || "Check your input.",
      };
    if (error instanceof AppError) return { ok: false, error: error.message };
    console.error(
      "Action failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return {
      ok: false,
      error:
        "The change could not be saved. Check for duplicate values and try again.",
    };
  }
}
