import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCurrent } from "@/modules/periods";
import { ReflectionPage } from "@/components/reflections/reflection-page";
export default async function CurrentReflection() {
  const user = await requireUser();
  if (!["STUDENT", "MANAGER", "ADMIN"].includes(user.role))
    redirect("/dashboard");
  const period = await getCurrent(user);
  return period ? (
    <ReflectionPage periodId={period.id} />
  ) : (
    <div className="empty-state">
      <h1>No review period yet.</h1>
      <p>Your administrator will open the next period soon.</p>
    </div>
  );
}
