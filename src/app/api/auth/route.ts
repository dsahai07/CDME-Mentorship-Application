import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { devAuthEnabled, SESSION_COOKIE, homeFor } from "@/lib/auth";
import { signSession } from "@/lib/auth/session";
import { errorResponse, sameOrigin } from "@/lib/http";
import { AppError } from "@/lib/policy";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    if (!devAuthEnabled())
      throw new AppError("Development login is disabled.", 403);
    const form = await request.formData();
    if (form.get("logout")) {
      const response = NextResponse.redirect(
        new URL("/login", request.url),
        303,
      );
      response.cookies.delete(SESSION_COOKIE);
      return response;
    }
    const id = z.string().min(1).parse(form.get("userId"));
    const user = await db.user.findUnique({ where: { id } });
    if (!user) throw new AppError("User not found.", 404);
    const response = NextResponse.redirect(
      new URL(homeFor(user.role), request.url),
      303,
    );
    response.cookies.set(SESSION_COOKIE, signSession(id), {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(request.url).protocol === "https:",
      path: "/",
      maxAge: 28800,
    });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
