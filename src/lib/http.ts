import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./policy";
import { Prisma } from "@prisma/client";
export function sameOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    throw new AppError("Invalid request origin.", 403);
}
export function errorResponse(error: unknown) {
  if (error instanceof AppError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  if (error instanceof ZodError)
    return NextResponse.json(
      { error: error.issues.map((i) => i.message).join(" ") },
      { status: 400 },
    );
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  )
    return NextResponse.json(
      { error: "This record already exists. Refresh and try again." },
      { status: 409 },
    );
  if (error instanceof SyntaxError)
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  console.error(error);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 },
  );
}
