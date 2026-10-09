import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { get } from "@/modules/reflections";
export default async function ReflectionLink({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireUser();
  const r = await get(actor, (await params).id);
  redirect(
    r.studentId === actor.id
      ? `/reflections/${r.periodId}`
      : `/team/${r.studentId}/${r.periodId}`,
  );
}
