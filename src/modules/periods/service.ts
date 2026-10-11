import { unstable_cache } from "next/cache";
import { canManageAdmin, type Actor } from "@/lib/policy";
import { AppError, Forbidden } from "@/lib/errors";
import { localDate, monthDates, monthKey } from "@/lib/dates";
import * as repo from "./repo";
import { periodSchema } from "./schema";
const cachedList = unstable_cache(repo.allPeriods, ["periods-v2"], {
  tags: ["periods"],
  revalidate: 60,
});
export async function list(actor: Actor) {
  if (!actor.isActive) throw new Forbidden();
  // Persistent cache hits are JSON; restore the Date values at the boundary.
  return (await cachedList()).map(p => ({ ...p, month: new Date(p.month), opensAt: new Date(p.opensAt), dueAt: new Date(p.dueAt), createdAt: new Date(p.createdAt), updatedAt: new Date(p.updatedAt) }));
}
export async function getCurrent(actor: Actor) {
  if (!actor.isActive) throw new Forbidden();
  return (
    (await list(actor)).find(
      (p) => p.month.toISOString().slice(0, 7) === monthKey(),
    ) ?? null
  );
}
export async function get(actor: Actor, id: string) {
  if (!actor.isActive) throw new Forbidden();
  return repo.getPeriod(id);
}
export async function save(actor: Actor, input: unknown) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  const data = periodSchema.parse(input);
  if (data.id) {
    const previous = await repo.getPeriod(data.id);
    if (!previous || previous.month.toISOString().slice(0, 7) !== data.month)
      throw new AppError(
        "An existing period’s calendar month cannot be changed.",
      );
  }
  const opensAt = localDate(data.opensAt),
    dueAt = localDate(data.dueAt);
  if (
    !Number.isFinite(+opensAt) ||
    !Number.isFinite(+dueAt) ||
    dueAt <= opensAt
  )
    throw new AppError("Due date must be after the opening date.");
  return repo.savePeriod(actor.id, data.id, {
    ...monthDates(data.month),
    opensAt,
    dueAt,
    statusOverride: data.statusOverride === "AUTO" ? null : data.statusOverride,
  });
}
