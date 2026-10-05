import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { sameOrigin, errorResponse } from "@/lib/http";
import { managerAction } from "@/lib/submissions";
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("comment"),
    body: z.string().trim().min(1, "Write a comment first.").max(10000),
  }),
  z.object({ action: z.literal("review") }),
  z.object({ action: z.literal("reopen") }),
]);
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    sameOrigin(request);
    const user = await apiUser("MANAGER");
    const input = schema.parse(await request.json());
    const { id } = await params;
    return Response.json(
      await managerAction(
        user,
        id,
        input.action,
        input.action === "comment" ? input.body : undefined,
      ),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
