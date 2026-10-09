import { authorizedCron } from "@/lib/cron";
import { sendReminders, deliverPending } from "@/modules/notifications";
export async function GET(request: Request) {
  if (!authorizedCron(request))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({
    ...(await sendReminders()),
    ...(await deliverPending()),
  });
}
