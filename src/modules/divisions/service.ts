import { canManageAdmin, type Actor } from "@/lib/policy";
import { Forbidden } from "@/lib/errors";
import * as repo from "./repo";
import { divisionSchema, memberSchema } from "./schema";
export async function list(actor: Actor) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  return repo.listDivisions();
}
export async function save(actor: Actor, input: unknown) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  const { id, ...data } = divisionSchema.parse(input);
  return repo.saveDivision(actor.id, id, data);
}
export async function member(actor: Actor, input: unknown) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  const d = memberSchema.parse(input);
  return repo.member(actor.id, d.divisionId, d.userId, d.remove);
}
