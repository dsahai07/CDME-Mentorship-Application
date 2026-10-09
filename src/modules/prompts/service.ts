import { unstable_cache } from "next/cache";
import { canManageAdmin, type Actor } from "@/lib/policy";
import { Forbidden } from "@/lib/errors";
import * as repo from "./repo";
import { promptSchema } from "./schema";
const cached = unstable_cache(repo.allPrompts, ["prompts"], {
  tags: ["prompts"],
  revalidate: 3600,
});
export async function list(actor: Actor, includeInactive = false) {
  if (!actor.isActive || (includeInactive && !canManageAdmin(actor)))
    throw new Forbidden();
  return (await cached()).filter((p) => includeInactive || p.isActive);
}
export async function save(actor: Actor, input: unknown) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  const { id, ...data } = promptSchema.parse(input);
  return repo.savePrompt(actor.id, id, data);
}
