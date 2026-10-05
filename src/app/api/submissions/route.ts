import { apiUser } from "@/lib/auth";
import { errorResponse, sameOrigin } from "@/lib/http";
import { saveSubmission } from "@/lib/submissions";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await apiUser("STUDENT");
    const input = await request.json();
    return Response.json(
      await saveSubmission(user, input, input.intent === "submit"),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
