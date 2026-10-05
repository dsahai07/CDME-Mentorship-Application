import { apiUser } from "@/lib/auth";
import { sameOrigin, errorResponse } from "@/lib/http";
import { saveUser } from "@/lib/users";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const actor = await apiUser("ADMIN");
    return Response.json(await saveUser(actor, await request.json()));
  } catch (e) {
    return errorResponse(e);
  }
}
