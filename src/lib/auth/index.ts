import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/policy";
import { verifySession } from "./session";
import { cache } from "react";
export const SESSION_COOKIE = "cdme-session";
// Entra replaces this provider; pages only depend on getUser/requireUser.
export interface AuthProvider {
  getUser(): Promise<User | null>;
}
export function devAuthEnabled() {
  return (
    process.env.AUTH_PROVIDER === "dev" && process.env.NODE_ENV !== "production"
  );
}
const devProvider: AuthProvider = {
  async getUser() {
    if (!devAuthEnabled()) return null;
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    const id = token ? verifySession(token) : null;
    return id ? db.user.findUnique({ where: { id } }) : null;
  },
};
export const authProvider: AuthProvider = devProvider;
// Request-scoped only: never retain roles or assignments between requests.
export const getUser = cache(async () => {
  return authProvider.getUser();
});
export async function requireUser(role?: Role) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (role && user.role !== role) redirect("/");
  return user;
}
export async function apiUser(role?: Role) {
  const user = await getUser();
  if (!user) throw new AppError("Please sign in.", 401);
  if (role && user.role !== role) throw new AppError("Access denied.", 403);
  return user;
}
export function homeFor(role: Role) {
  return role === "STUDENT"
    ? "/student"
    : role === "MANAGER"
      ? "/manager"
      : "/admin";
}
