import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { get } from "@/modules/reflections";
export default async function ReflectionLink({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireUser();
  const r = await get(actor, (await params).id).catch((error) => {
    if (error instanceof AppError) notFound();
    throw error;
  });
  redirect(
    r.studentId === actor.id
      ? `/reflections/${r.periodId}`
      : `/team/${r.studentId}/${r.periodId}`,
  );
}
