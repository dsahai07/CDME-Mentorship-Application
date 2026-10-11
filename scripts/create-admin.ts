import { PrismaClient } from "@prisma/client";
import { z } from "zod";
const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().transform((v) => v.toLowerCase()),
});
async function main() {
  const data = schema.parse({ name: process.argv[2], email: process.argv[3] });
  if (
    data.email.split("@")[1] !== (process.env.ALLOWED_EMAIL_DOMAIN || "osu.edu")
  )
    throw new Error("Use the configured university email domain.");
  const db = new PrismaClient();
  try {
    await db.$transaction(async (tx) => {
      const row = await tx.user.upsert({
        where: { email: data.email },
        create: { ...data, role: "ADMIN" },
        update: { name: data.name, role: "ADMIN", isActive: true },
      });
      await tx.auditLog.create({
        data: {
          action: "user.admin-bootstrap",
          entityType: "User",
          entityId: row.id,
          metadata: { source: "operator-cli" },
        },
      });
    });
    console.log(
      "Administrator provisioned. Sign in with the matching OSU account.",
    );
  } finally {
    await db.$disconnect();
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : "Bootstrap failed");
  process.exitCode = 1;
});
