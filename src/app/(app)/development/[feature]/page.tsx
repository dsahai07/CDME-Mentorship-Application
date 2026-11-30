import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { workspace } from "@/modules/development/service";
import { DevelopmentWorkflows } from "@/components/development/workflows";
export default async function DevelopmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ feature: string }>;
  searchParams: Promise<{ student?: string }>;
}) {
  const actor = await requireUser();
  const { feature } = await params;
  if (!["goals", "evaluations"].includes(feature)) notFound();
  if (["MANAGEMENT_ADMIN", "RESEARCHER"].includes(actor.role))
    redirect("/historical-data");
  const query = await searchParams;
  const data = await workspace(actor, query.student).catch((e) => {
    if (e instanceof AppError) notFound();
    throw e;
  });
  const student = data.students[0];
  return (
    <>
      <h1>
        {feature === "goals" ? "Goal setting" : "Performance evaluations"}
      </h1>
      {actor.role !== "STUDENT" && (
        <form>
          <label>
            Student
            <select name="student" defaultValue={student?.id}>
              {(await workspace(actor)).students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <button className="button">Open student</button>
        </form>
      )}
      {student ? (
        <DevelopmentWorkflows
          key={`${student.id}-${feature}`}
          initial={student}
          initialVersion={data.versions[student.id]}
          role={actor.role === "STUDENT" ? "student" : "staff"}
          feature={feature as "goals" | "evaluations"}
        />
      ) : (
        <p>No students in your scope.</p>
      )}
    </>
  );
}
