import { getCurrentUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { research } from "@/modules/development/service";
import { ZodError } from "zod";
export async function GET(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return new Response("Sign in required", { status: 401 });
  try {
    const url = new URL(request.url);
    const result = await research(actor, {
      year: url.searchParams.get("year"),
      feature: url.searchParams.get("feature"),
    });
    return new Response(result.csv, {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": `attachment; filename="prism-${result.year}-${result.feature}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AppError)
      return new Response(e.message, { status: e.status });
    if (e instanceof ZodError)
      return new Response("Invalid year or feature", { status: 400 });
    throw e;
  }
}
