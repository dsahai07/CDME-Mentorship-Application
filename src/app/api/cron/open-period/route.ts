import { authorizedCron } from "@/lib/cron";
import { openCurrentPeriod, deliverPending } from "@/modules/notifications";
import { revalidateTag } from "next/cache";
export async function GET(request: Request) {
  if (!authorizedCron(request))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const period = await openCurrentPeriod();
  revalidateTag("periods", { expire: 0 });
  await deliverPending();
  return Response.json({ periodId: period.id });
}
