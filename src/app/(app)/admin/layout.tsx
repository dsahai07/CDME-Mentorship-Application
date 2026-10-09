import { requireUser } from "@/lib/auth";
import { canManageAdmin } from "@/lib/policy";
import { redirect } from "next/navigation";
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!canManageAdmin(await requireUser())) redirect("/dashboard");
  return children;
}
