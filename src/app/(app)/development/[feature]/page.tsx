import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { workspace } from "@/modules/development/service";
import { DevelopmentWorkflows } from "@/components/development/workflows";
import { StudentPicker } from "@/components/team/student-picker";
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
  const allStudents =
    actor.role !== "STUDENT" ? (await workspace(actor)).students : [];
  return (
    <>
      <h1>
        {feature === "goals" ? "Goal setting" : "Performance evaluations"}
      </h1>
      {actor.role !== "STUDENT" && allStudents.length > 0 && (
        <StudentPicker
          students={allStudents.map((s) => ({
            id: s.id,
            name: s.name,
            division: s.division,
          }))}
          selectedId={student?.id}
          basePath={`/development/${feature}`}
        />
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
        <div className="empty-state">
          <h2>No students assigned yet.</h2>
          <p>
            You currently have no assigned students or teams. An administrator
            can connect you with your mentees.
          </p>
        </div>
      )}
    </>
  );
}
