import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
export const TIME_ZONE = "America/New_York";
export function dateLabel(date: Date | string, pattern = "MMM d, yyyy") {
  return formatInTimeZone(date, TIME_ZONE, pattern);
}
export function monthKey(now = new Date()) {
  return dateLabel(now, "yyyy-MM");
}
export function monthDates(
  key: string,
  offset = Number(process.env.DEFAULT_DUE_DAY_OFFSET || 0),
) {
  if (
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(key) ||
    !Number.isInteger(offset) ||
    Math.abs(offset) > 60
  )
    throw new Error("Invalid period dates");
  const [year, month] = key.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, offset));
  const dueDay = last.toISOString().slice(0, 10);
  return {
    month: new Date(`${key}-01T00:00:00Z`),
    label: new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${key}-01T12:00:00Z`)),
    opensAt: fromZonedTime(`${key}-01T00:00:00`, TIME_ZONE),
    dueAt: fromZonedTime(`${dueDay}T23:59:59.999`, TIME_ZONE),
  };
}
export function localInput(date: Date) {
  return dateLabel(date, "yyyy-MM-dd'T'HH:mm");
}
export function localDate(value: string) {
  return fromZonedTime(value, TIME_ZONE);
}
export function periodStatus(
  period: { opensAt: Date; dueAt: Date; statusOverride?: string | null },
  now = new Date(),
) {
  return (
    period.statusOverride ??
    (now < period.opensAt ? "UPCOMING" : now > period.dueAt ? "CLOSED" : "OPEN")
  );
}
export function daysUntil(date: Date, now = new Date()) {
  return Math.round(
    (Date.parse(dateLabel(date, "yyyy-MM-dd")) -
      Date.parse(dateLabel(now, "yyyy-MM-dd"))) /
      86400000,
  );
}
