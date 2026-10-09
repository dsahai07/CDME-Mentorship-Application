import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { monthDates } from "../src/lib/dates";
export const columnMap = {
  email: "Email",
  name: "Name",
  month: "Month",
  title: "Job Title",
  submittedAt: "Submitted At",
  prompts: {
    worked_on: "What I worked on",
    need_help: "What I need help with",
    next_month: "What I'm planning for next month",
    learned: "What I learned",
  },
};
const schema = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  name: z.string().trim().min(1),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  title: z.string().max(150),
  submittedAt: z.date(),
  answers: z.record(z.string(), z.string().max(10000)),
});
async function main() {
  const file = process.argv[2];
  if (!file)
    throw new Error(
      "Usage: pnpm import:smartsheet path/to/export.csv [--apply]. Validate first; --apply writes the records.",
    );
  const rows = parse(readFileSync(file, "utf8"), {
    columns: true,
    skip_empty_lines: true,
    bom: true,
  }) as Record<string, string>[];
  const records = rows.map((r, i) => {
    const dates = monthDates(r[columnMap.month]);
    const result = schema.safeParse({
      email: r[columnMap.email]?.trim(),
      name: r[columnMap.name],
      month: r[columnMap.month],
      title: r[columnMap.title] || "",
      submittedAt: r[columnMap.submittedAt]
        ? new Date(r[columnMap.submittedAt])
        : dates.dueAt,
      answers: Object.fromEntries(
        Object.entries(columnMap.prompts).map(([key, column]) => [
          key,
          r[column] || "",
        ]),
      ),
    });
    if (!result.success)
      throw new Error(
        `CSV row ${i + 2}: ${result.error.issues.map((issue) => issue.message).join(", ")}`,
      );
    return result.data;
  });
  const identities = new Set<string>();
  for (const r of records) {
    const key = `${r.email}:${r.month}`;
    if (identities.has(key))
      throw new Error(
        `Duplicate email/month in CSV: row ${records.indexOf(r) + 2}`,
      );
    identities.add(key);
  }
  if (!process.argv.includes("--apply")) {
    console.log(
      `Validated ${records.length} rows. Rerun with --apply to import. Existing reflections are never overwritten.`,
    );
    return;
  }
  const db = new PrismaClient();
  let imported = 0;
  try {
    const prompts = await db.prompt.findMany({
      where: { key: { in: Object.keys(columnMap.prompts) } },
    });
    if (prompts.length !== 4)
      throw new Error("Seed the four standard prompts before importing.");
    for (const r of records)
      await db.$transaction(async (tx) => {
        const user = await tx.user.upsert({
          where: { email: r.email },
          update: {},
          create: {
            email: r.email,
            name: r.name,
            jobTitle: r.title,
            jobTitleSource: "IMPORT",
            role: "STUDENT",
          },
        });
        const dates = monthDates(r.month);
        const period = await tx.reviewPeriod.upsert({
          where: { month: dates.month },
          update: {},
          create: { ...dates, status: "CLOSED" },
        });
        if (
          await tx.reflection.findUnique({
            where: {
              studentId_periodId: { studentId: user.id, periodId: period.id },
            },
          })
        )
          return;
        const reflection = await tx.reflection.create({
          data: {
            studentId: user.id,
            periodId: period.id,
            status: "SUBMITTED",
            submittedAt: r.submittedAt,
            studentTitleSnapshot: r.title,
            answers: {
              create: prompts.map((p) => ({
                promptId: p.id,
                promptLabelSnapshot: p.label,
                body: r.answers[p.key],
              })),
            },
          },
        });
        await tx.auditLog.create({
          data: {
            action: "reflection.import",
            entityType: "Reflection",
            entityId: reflection.id,
            metadata: { source: "smartsheet" },
          },
        });
        imported++;
      });
  } finally {
    await db.$disconnect();
  }
  console.log(
    `Imported ${imported}; skipped ${records.length - imported} existing reflections.`,
  );
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : "Import failed");
  process.exitCode = 1;
});
