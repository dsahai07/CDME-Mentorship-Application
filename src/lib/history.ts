import { db } from "./db";
export const HISTORY_PAGE_SIZE = 12;
export const historySelect = {
  id: true,
  month: true,
  status: true,
  submittedAt: true,
} as const;
export function historyCursor(value?: string) {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : undefined;
}
// Call only after ownership / assignment authorization. Keyset pagination uses
// the existing (studentId, month) unique index and avoids scanning skipped rows.
export async function historyPage(studentId: string, before?: string) {
  const rows = await db.quadChartSubmission.findMany({
    where: { studentId, ...(before ? { month: { lt: before } } : {}) },
    select: historySelect,
    orderBy: { month: "desc" },
    take: HISTORY_PAGE_SIZE + 1,
  });
  return {
    submissions: rows.slice(0, HISTORY_PAGE_SIZE),
    next:
      rows.length > HISTORY_PAGE_SIZE
        ? rows[HISTORY_PAGE_SIZE - 1].month
        : undefined,
  };
}
