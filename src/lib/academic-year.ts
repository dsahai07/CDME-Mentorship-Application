// CDME school years run August 1 through July 31, in Eastern time.
export function academicYear(period?: string) {
  if (!period) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    period = `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
  }
  const [year, month] = period.split("-").map(Number);
  return month >= 8 ? year : year - 1;
}
export const yearLabel = (year?: number | null) =>
  year == null ? "Academic year unassigned" : `${year}–${year + 1}`;
export const schoolYearKey = (year: number) => `${year}-${year + 1}`;
export function parseSchoolYear(key: string): number {
  if (/^\d{4}-\d{4}$/.test(key)) return Number(key.slice(0, 4));
  if (/^\d{4}$/.test(key)) return Number(key);
  return academicYear(key);
}
export function defaultPeriodForYear(year: number) {
  const current = academicYear();
  if (year === current) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
  }
  return `${year}-08`;
}
export const inYear = (period: string, year: number) =>
  academicYear(period) === year;
export function yearOptions(values: (number | null | undefined)[] = []) {
  const current = academicYear();
  return [
    ...new Set([
      current + 1,
      current,
      current - 1,
      current - 2,
      ...values.filter((v): v is number => v != null),
    ]),
  ].sort((a, b) => b - a);
}
