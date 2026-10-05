import { requireUser, homeFor } from "@/lib/auth";
import { redirect } from "next/navigation";
export default async function Home() {
  const user = await requireUser();
  redirect(homeFor(user.role));
}
