import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ReflectionPage } from "@/components/reflections/reflection-page";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ periodId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requireUser();
  if (!["STUDENT", "MANAGER", "ADMIN"].includes(user.role))
    redirect("/dashboard");
  const { periodId } = await params;
  const { page } = await searchParams;
  return (
    <ReflectionPage
      periodId={periodId}
      commentPage={Math.max(1, Number(page) || 1)}
    />
  );
}
