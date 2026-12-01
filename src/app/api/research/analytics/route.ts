import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { researchDashboard } from "@/modules/development/service";

export async function GET(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  try {
    const url = new URL(request.url);
    const data = await researchDashboard(actor, {
      year: url.searchParams.get("year") ?? undefined,
      team: url.searchParams.get("team") ?? "",
    });
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AppError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    if (e instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid research filter parameters." },
        { status: 400 },
      );
    }
    throw e;
  }
}
