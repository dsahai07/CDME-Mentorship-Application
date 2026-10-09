import { db } from "@/lib/db";
import { monthDates, daysUntil, periodStatus } from "@/lib/dates";
export const listNotifications = (userId: string, page: number) =>
  db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * 30,
    take: 31,
  });
export const unreadCount = (userId: string) =>
  db.notification.count({ where: { userId, readAt: null } });
export const markRead = (userId: string, id?: string) =>
  db.notification.updateMany({
    where: { userId, ...(id ? { id } : {}), readAt: null },
    data: { readAt: new Date() },
  });
export const preferences = (userId: string) =>
  db.notificationPreference.findUnique({ where: { userId } });
export const savePreferences = (
  userId: string,
  data: {
    emailReminders: boolean;
    emailReviews: boolean;
    emailComments: boolean;
  },
) =>
  db.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
export const pendingEmails = () =>
  db.notification.findMany({
    where: {
      emailedAt: null,
      user: { isActive: true },
      createdAt: { gte: new Date(Date.now() - 7 * 86400000) },
    },
    include: { user: { select: { email: true, preferences: true } } },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
export const emailed = (id: string) =>
  db.notification.update({ where: { id }, data: { emailedAt: new Date() } });
export async function openPeriod(key: string) {
  return db.$transaction(async (tx) => {
    const dates = monthDates(key);
    const period = await tx.reviewPeriod.upsert({
      where: { month: dates.month },
      update: {},
      create: { ...dates, status: "OPEN" },
    });
    const users = await tx.user.findMany({
      where: { isActive: true, role: "STUDENT" },
      select: { id: true },
    });
    await tx.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        periodId: period.id,
        type: "PERIOD_OPENED",
        title: `${period.label} is open`,
        body: "Your next monthly reflection is ready.",
        dedupeKey: `opened:${period.id}:${u.id}`,
      })),
      skipDuplicates: true,
    });
    return period;
  });
}
export async function reminders(now: Date) {
  const periods = await db.reviewPeriod.findMany({
    where: {
      dueAt: {
        gte: new Date(+now - 2 * 86400000),
        lte: new Date(+now + 4 * 86400000),
      },
    },
    include: {
      reflections: {
        where: { status: "SUBMITTED" },
        select: { studentId: true },
      },
    },
  });
  const students = await db.user.findMany({
    where: { role: "STUDENT", isActive: true },
    select: { id: true },
  });
  let count = 0;
  for (const p of periods) {
    const days = daysUntil(p.dueAt, now);
    if (
      ![3, 0, -1].includes(days) ||
      p.statusOverride === "CLOSED" ||
      (days >= 0 && periodStatus(p, now) !== "OPEN")
    )
      continue;
    const submitted = new Set(p.reflections.map((r) => r.studentId));
    const result = await db.notification.createMany({
      data: students
        .filter((s) => !submitted.has(s.id))
        .map((s) => ({
          userId: s.id,
          periodId: p.id,
          type: "REMINDER",
          title:
            days === -1
              ? "Your reflection is overdue"
              : days === 0
                ? "Your reflection is due today"
                : "Your reflection is due in 3 days",
          body:
            days === -1 && periodStatus(p, now) === "CLOSED"
              ? `${p.label}. Contact your administrator to reopen this period.`
              : `${p.label}. Take a moment to capture your progress.`,
          dedupeKey: `reminder:${p.id}:${s.id}:${p.dueAt.toISOString()}:${days}`,
        })),
      skipDuplicates: true,
    });
    count += result.count;
  }
  return { created: count };
}
