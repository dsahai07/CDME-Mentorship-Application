import type { Actor } from "@/lib/policy";
import { Forbidden } from "@/lib/errors";
import { mailer } from "@/lib/mailer";
import { monthKey } from "@/lib/dates";
import * as repo from "./repo";
import { preferencesSchema } from "./schema";
const check = (actor: Actor) => {
  if (!actor.isActive) throw new Forbidden();
};
export async function listMine(actor: Actor, page = 1) {
  check(actor);
  return repo.listNotifications(actor.id, Math.max(1, page));
}
export async function unreadCount(actor: Actor) {
  check(actor);
  return repo.unreadCount(actor.id);
}
export async function markRead(actor: Actor, id?: string) {
  check(actor);
  return repo.markRead(actor.id, id);
}
export async function preferences(actor: Actor) {
  check(actor);
  return (
    (await repo.preferences(actor.id)) ?? {
      emailReminders: true,
      emailReviews: true,
      emailComments: true,
    }
  );
}
export async function savePreferences(actor: Actor, input: unknown) {
  check(actor);
  return repo.savePreferences(actor.id, preferencesSchema.parse(input));
}
// Internal background operations are invoked only after an authorized mutation or cron request.
export async function deliverPending() {
  if (!process.env.RESEND_API_KEY) return { sent: 0 };
  let sent = 0;
  for (const row of await repo.pendingEmails()) {
    const pref = row.user.preferences;
    const allowed =
      row.type === "REMINDER" || row.type === "PERIOD_OPENED"
        ? pref?.emailReminders !== false
        : row.type === "COMMENT_ADDED"
          ? pref?.emailComments !== false
          : pref?.emailReviews !== false;
    if (!allowed) continue;
    try {
      if (
        await mailer.send({
          to: row.user.email,
          subject: row.title,
          text: `${row.body}\n\n${process.env.APP_URL || "http://localhost:3000"}/notifications`,
          key: row.id,
        })
      ) {
        await repo.emailed(row.id);
        sent++;
      }
    } catch {
      console.warn("Notification delivery deferred", row.id);
    }
  }
  return { sent };
}
export const openCurrentPeriod = () => repo.openPeriod(monthKey());
export const sendReminders = (now = new Date()) => repo.reminders(now);
