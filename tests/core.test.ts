import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { canReadStudent, canManageStudent } from "../src/lib/policy";
import { signSession, verifySession } from "../src/lib/auth/session";
import { saveSubmission } from "../src/lib/submissions";
import { submitSchema, monthSchema } from "../src/lib/validation";
test("student and manager authorization is limited to ownership and assignment", () => {
  const student = { id: "s1", managerId: "m1" };
  assert.equal(canReadStudent({ id: "s1", role: "STUDENT" }, student), true);
  assert.equal(canReadStudent({ id: "s2", role: "STUDENT" }, student), false);
  assert.equal(canReadStudent({ id: "m1", role: "MANAGER" }, student), true);
  assert.equal(canReadStudent({ id: "m2", role: "MANAGER" }, student), false);
  assert.equal(canReadStudent({ id: "a1", role: "ADMIN" }, student), false);
  assert.equal(canManageStudent({ id: "s1", role: "STUDENT" }, student), false);
  assert.equal(canManageStudent({ id: "m1", role: "MANAGER" }, student), true);
  assert.equal(canManageStudent({ id: "m2", role: "MANAGER" }, student), false);
  assert.equal(
    canReadStudent(
      { id: "m1", role: "MANAGER" },
      { ...student, managerId: null },
    ),
    false,
  );
});
test("signed sessions reject tampering and expire", () => {
  process.env.SESSION_SECRET = "test-secret-012345678901234567890123456789";
  const token = signSession("s1", 1000);
  assert.equal(verifySession(token, 1001), "s1");
  assert.equal(verifySession(token + "x", 1001), null);
  assert.equal(verifySession(token, 1000 + 8 * 3600000), null);
  assert.equal(verifySession("not-a-session"), null);
});
test("submission validation requires meaningful answers and valid past/current months", () => {
  const data = {
    month: "2025-01",
    workedOn: "a",
    needHelpWith: "b",
    planningNext: "c",
    learned: "",
  };
  assert.equal(submitSchema.safeParse(data).success, true);
  assert.equal(
    submitSchema.safeParse({ ...data, workedOn: "  " }).success,
    false,
  );
  assert.equal(monthSchema.safeParse("2025-13").success, false);
  assert.equal(monthSchema.safeParse("2999-01").success, false);
});
test("real database enforces monthly uniqueness and locks submitted answers", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cdme-test-"));
  const file = path.join(dir, "test.db");
  writeFileSync(file, "");
  const url = `file:${file.replaceAll("\\", "/")}`;
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" },
  );
  const client = new PrismaClient({ datasources: { db: { url } } });
  try {
    await client.user.create({
      data: {
        id: "s1",
        name: "Test Student",
        email: "s1@example.edu",
        role: "STUDENT",
      },
    });
    const actor = { id: "s1", role: "STUDENT" as const };
    const answers = {
      month: "2025-01",
      workedOn: "Built fixture",
      needHelpWith: "Review",
      planningNext: "Test",
      learned: "",
    };
    const first = await saveSubmission(actor, answers, false, client);
    const second = await saveSubmission(
      actor,
      { ...answers, workedOn: "Revised fixture" },
      false,
      client,
    );
    assert.equal(first.id, second.id);
    await assert.rejects(
      client.quadChartSubmission.create({
        data: { studentId: "s1", month: answers.month },
      }),
      (e: { code?: string }) => e.code === "P2002",
    );
    await assert.rejects(
      saveSubmission({ id: "s1", role: "MANAGER" }, answers, false, client),
      /Only students/,
    );
    const submitted = await saveSubmission(actor, answers, true, client);
    assert.equal(submitted.status, "SUBMITTED");
    assert.ok(submitted.submittedAt);
    await assert.rejects(
      saveSubmission(
        actor,
        { ...answers, workedOn: "Overwrite" },
        false,
        client,
      ),
      /already submitted/,
    );
    await assert.rejects(
      saveSubmission(actor, answers, true, client),
      /already submitted/,
    );
    assert.equal(await client.quadChartSubmission.count(), 1);
    assert.equal(
      (
        await client.quadChartSubmission.findUniqueOrThrow({
          where: { id: first.id },
        })
      ).workedOn,
      "Built fixture",
    );
  } finally {
    await client.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  }
});
