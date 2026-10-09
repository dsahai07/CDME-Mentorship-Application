import { canManageAdmin, type Actor } from "@/lib/policy";
import { AppError, Forbidden } from "@/lib/errors";
import * as repo from "./repo";
import { identitySchema, userSchema } from "./schema";
export async function list(actor: Actor, page = 1) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  return repo.listUsers(page);
}
export async function options(actor: Actor) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  return repo.userOptions();
}
export async function save(actor: Actor, input: unknown) {
  if (!canManageAdmin(actor)) throw new Forbidden();
  const { id, ...data } = userSchema.parse(input);
  try {
    return await repo.saveUser(id, data, actor.id);
  } catch (e) {
    if (e instanceof Error && /^(Keep|End)/.test(e.message))
      throw new AppError(e.message);
    throw e;
  }
}
// Authentication is the only entry point without a signed-in actor; accepts verified token claims only.
export async function resolveIdentity(input: unknown) {
  const data = identitySchema.parse(input);
  if (
    data.email.split("@")[1] !==
    (process.env.ALLOWED_EMAIL_DOMAIN || "osu.edu").toLowerCase()
  )
    throw new Forbidden("Use your approved university account.");
  let user = await repo.matchIdentity(data.oid, data.email);
  if (user && (!user.isActive || (user.entraOid && user.entraOid !== data.oid)))
    throw new Forbidden(
      "Your account is unavailable. Contact the program administrator.",
    );
  if (!user) {
    if (process.env.AUTO_PROVISION !== "true")
      throw new Forbidden(
        "Ask a CDME administrator to provision your account.",
      );
    user = await repo.createUser({
      email: data.email,
      name: data.name,
      entraOid: data.oid,
      role: "STUDENT",
    });
  }
  return repo.updateIdentity(user.id, {
    email: data.email,
    name: data.name,
    entraOid: data.oid,
    lastLoginAt: new Date(),
  });
}
