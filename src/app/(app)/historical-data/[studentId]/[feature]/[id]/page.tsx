import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { historicalRecord } from "@/modules/development/service";
import { HistoricalDetail } from "@/components/demo/history";
import type { Feature } from "@/lib/prism-reporting";
import "@/components/demo/prism.css";
export default async function Detail({
  params,
}: {
  params: Promise<{ studentId: string; feature: string; id: string }>;
}) {
  const actor = await requireUser();
  const { studentId, feature, id } = await params;
  const student = await historicalRecord(actor, studentId, feature, id).catch(
    (error) => {
      if (error instanceof AppError) notFound();
      throw error;
    },
  );
  return (
    <div className="prism-connected">
      <Link href="/historical-data">Back to Historical Data</Link>
      <h1>{student.name} · Historical record</h1>
      <HistoricalDetail
        student={student}
        feature={feature as Feature}
        id={id}
      />
    </div>
  );
}
