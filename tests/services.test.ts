import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import EmbeddedPostgres from "embedded-postgres";
import { mkdir, mkdtemp } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { readFileSync } from "node:fs";
import { db } from "../src/lib/db";
import * as reflections from "../src/modules/reflections";
import * as comments from "../src/modules/comments";
import * as mentorship from "../src/modules/mentorship";
import * as users from "../src/modules/users";
import * as periods from "../src/modules/periods";
import * as prompts from "../src/modules/prompts";
import * as divisions from "../src/modules/divisions";
import * as notifications from "../src/modules/notifications";
import { monthDates, monthKey, localInput } from "../src/lib/dates";
import type { User, ReviewPeriod, Prompt } from "@prisma/client";
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("../src/lib/db", async () => {
  const { PrismaClient } = await import("@prisma/client");
  return {
    db: new PrismaClient({
      datasourceUrl:
        "postgresql://postgres:postgres@127.0.0.1:5434/test?connection_limit=1",
    }),
  };
});
let database: EmbeddedPostgres,
  student: User,
  manager: User,
  otherManager: User,
  admin: User,
  period: ReviewPeriod,
  prompt: Prompt,
  reflectionId: string;
beforeAll(async () => {
  process.env.DATABASE_URL =
    "postgresql://postgres:postgres@127.0.0.1:5434/test?connection_limit=1";
  const base = resolve(".local");
  await mkdir(base, { recursive: true });
  const databaseDir = await mkdtemp(resolve(base, "test-postgres-"));
  if (!databaseDir.startsWith(base + sep))
    throw new Error("Unsafe test database path");
  database = new EmbeddedPostgres({
    databaseDir,
    user: "postgres",
    password: "postgres",
    port: 5434,
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
    onLog: () => {},
    onError: () => {},
  });
  await database.initialise();
  await database.start();
  await database.createDatabase("test");
  const client = database.getPgClient("test");
  await client.connect();
  await client.query(
    readFileSync(
      "prisma/migrations/20261009000000_mentorship/migration.sql",
      "utf8",
    ),
  );
  await client.query(
    readFileSync(
      "prisma/migrations/20261009000001_constraints/migration.sql",
      "utf8",
    ),
  );
  await client.end();
  admin = await db.user.create({
    data: { name: "Admin", email: "admin@osu.edu", role: "ADMIN" },
  });
  manager = await db.user.create({
    data: { name: "Manager", email: "manager@osu.edu", role: "MANAGER" },
  });
  otherManager = await db.user.create({
    data: { name: "Other", email: "other@osu.edu", role: "MANAGER" },
  });
  student = await db.user.create({
    data: {
      name: "Student",
      email: "student@osu.edu",
      jobTitle: "Original title",
      jobTitleSource: "MANUAL",
    },
  });
  period = await db.reviewPeriod.create({
    data: { ...monthDates(monthKey()), statusOverride: "OPEN" },
  });
  prompt = await db.prompt.create({
    data: { key: "worked_on", label: "Original question", sortOrder: 1 },
  });
  await mentorship.assign(admin, {
    studentId: student.id,
    managerId: manager.id,
  });
});
afterAll(async () => {
  await db.$disconnect();
  await database?.stop();
});
describe.sequential("authorized services with real PostgreSQL", () => {
  it("creates a single draft lazily and returns it consistently", async () => {
    const a = await reflections.getOrCreateDraft(student, period.id);
    const b = await reflections.getOrCreateDraft(student, period.id);
    expect(a?.id).toBe(b?.id);
    expect(a?.answers).toHaveLength(1);
    reflectionId = a!.id;
  });
  it("rejects empty submission and unauthorized writes", async () => {
    await expect(
      reflections.submit(student, { reflectionId, version: 0, answers: [] }),
    ).rejects.toThrow("at least one");
    await expect(
      reflections.saveDraft(manager, { reflectionId, version: 0, answers: [] }),
    ).rejects.toThrow("read-only");
  });
  it("saves changed fields and rejects stale versions", async () => {
    const saved = await reflections.saveDraft(student, {
      reflectionId,
      version: 0,
      answers: [{ promptId: prompt.id, body: "A useful experiment." }],
    });
    expect(saved.version).toBe(1);
    await expect(
      reflections.saveDraft(student, {
        reflectionId,
        version: 0,
        answers: [{ promptId: prompt.id, body: "Stale" }],
      }),
    ).rejects.toThrow("another tab");
  });
  it("submits with snapshots, audit and manager notification", async () => {
    await reflections.submit(student, {
      reflectionId,
      version: 1,
      answers: [],
    });
    const r = await reflections.get(student, reflectionId);
    expect(r.studentTitleSnapshot).toBe("Original title");
    expect(r.answers[0].promptLabelSnapshot).toBe("Original question");
    expect(
      await db.auditLog.count({
        where: { entityId: reflectionId, action: "reflection.submit" },
      }),
    ).toBe(1);
    expect(await notifications.unreadCount(manager)).toBe(1);
  });
  it("allows edits while submitted and unreviewed", async () => {
    await reflections.saveDraft(student, {
      reflectionId,
      version: 2,
      answers: [{ promptId: prompt.id, body: "Updated experiment." }],
    });
    expect((await reflections.get(student, reflectionId)).status).toBe(
      "SUBMITTED",
    );
  });
  it("enforces visibility, quadrant linkage, and one reply level", async () => {
    const shared = await comments.add(manager, {
      reflectionId,
      promptId: prompt.id,
      body: "Shared feedback",
      visibility: "SHARED",
    });
    const secret = await comments.add(manager, {
      reflectionId,
      body: "PRIVATE-NEVER-SERIALIZE",
      visibility: "MANAGER_ONLY",
    });
    const studentRows = await comments.listForReflection(student, reflectionId);
    expect(JSON.stringify(studentRows)).not.toContain(
      "PRIVATE-NEVER-SERIALIZE",
    );
    expect(
      await comments.listForReflection(manager, reflectionId),
    ).toHaveLength(2);
    await expect(
      comments.add(student, {
        reflectionId,
        body: "private",
        visibility: "MANAGER_ONLY",
      }),
    ).rejects.toThrow();
    await expect(
      comments.add(student, {
        reflectionId,
        parentId: secret.id,
        body: "reply",
        visibility: "SHARED",
      }),
    ).rejects.toThrow();
    const reply = await comments.add(student, {
      reflectionId,
      promptId: prompt.id,
      parentId: shared.id,
      body: "Thank you",
    });
    await expect(
      comments.add(manager, {
        reflectionId,
        promptId: prompt.id,
        parentId: reply.id,
        body: "Nested too far",
      }),
    ).rejects.toThrow("Replies");
    await comments.edit(student, {
      id: reply.id,
      body: "Thanks, I’ll bring my notes.",
    });
    await comments.edit(student, { id: reply.id, body: null });
    expect(
      (await comments.listForReflection(student, reflectionId)).some(
        (c) => c.id === reply.id,
      ),
    ).toBe(false);
    await expect(
      comments.edit(student, { id: shared.id, body: "Tampered" }),
    ).rejects.toThrow();
  });
  it("review locks edits, follows up, notifies, and reopens", async () => {
    await reflections.setReviewStatus(manager, {
      reflectionId,
      status: "FOLLOW_UP",
    });
    await expect(
      reflections.saveDraft(student, { reflectionId, version: 4, answers: [] }),
    ).rejects.toThrow("read-only");
    await reflections.setReviewStatus(manager, {
      reflectionId,
      status: "REVIEWED",
    });
    await reflections.setReviewStatus(manager, {
      reflectionId,
      status: "REOPEN",
    });
    expect((await reflections.get(student, reflectionId)).status).toBe("DRAFT");
  });
  it("ends old assignment, preserves history, and removes all former-mentor access", async () => {
    await mentorship.assign(admin, {
      studentId: student.id,
      managerId: otherManager.id,
    });
    expect(await mentorship.list(admin, student.id)).toHaveLength(2);
    await expect(reflections.get(manager, reflectionId)).rejects.toThrow();
    await expect(
      comments.listForReflection(manager, reflectionId),
    ).rejects.toThrow();
    expect((await reflections.get(otherManager, reflectionId)).id).toBe(
      reflectionId,
    );
    expect(await mentorship.listMentees(manager, period.id)).toHaveLength(0);
    expect(await mentorship.listMentees(otherManager, period.id)).toHaveLength(
      1,
    );
  });
  it("checks self-assignment and database overlapping-primary constraints", async () => {
    await expect(
      mentorship.assign(admin, {
        studentId: student.id,
        managerId: student.id,
      }),
    ).rejects.toThrow();
    await expect(
      db.mentorAssignment.create({
        data: {
          studentId: student.id,
          managerId: manager.id,
          endDate: new Date(Date.now() + 86400000),
        },
      }),
    ).rejects.toThrow();
  });
  it("supports a fifth prompt and preserves submitted labels on rename", async () => {
    for (let i = 2; i <= 5; i++)
      await prompts.save(admin, {
        key: `prompt_${i}`,
        label: `Question ${i}`,
        sortOrder: i,
      });
    expect(await prompts.list(student)).toHaveLength(5);
    await prompts.save(admin, {
      id: prompt.id,
      key: prompt.key,
      label: "Renamed question",
      sortOrder: 1,
    });
    expect(
      (await reflections.get(student, reflectionId)).answers[0]
        .promptLabelSnapshot,
    ).toBe("Original question");
    await expect(
      prompts.save(student, { key: "nope", label: "Nope", sortOrder: 6 }),
    ).rejects.toThrow();
  });
  it("denies closed-period drafts and permits admin backfill edits", async () => {
    const r = await reflections.get(student, reflectionId);
    await periods.save(admin, {
      id: period.id,
      month: monthKey(),
      opensAt: localInput(period.opensAt),
      dueAt: localInput(period.dueAt),
      statusOverride: "CLOSED",
    });
    await expect(
      reflections.saveDraft(student, {
        reflectionId,
        version: r.version,
        answers: [],
      }),
    ).rejects.toThrow();
    await reflections.saveDraft(admin, {
      reflectionId,
      version: r.version,
      answers: [{ promptId: prompt.id, body: "Admin backfill" }],
    });
    expect(
      await reflections.getOrCreateDraft(otherManager, period.id),
    ).toBeNull();
    expect(await periods.getCurrent(student)).not.toBeNull();
    expect(await periods.list(student)).toHaveLength(1);
  });
  it("manages users, protects last admin, and denies students admin access", async () => {
    await expect(
      users.save(student, { email: "x@osu.edu", name: "X", role: "ADMIN" }),
    ).rejects.toThrow();
    await expect(
      users.save(admin, {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: "STUDENT",
      }),
    ).rejects.toThrow("at least one");
    await expect(
      users.save(admin, {
        id: otherManager.id,
        email: otherManager.email,
        name: otherManager.name,
        role: "STUDENT",
      }),
    ).rejects.toThrow("assignments");
    const newUser = await users.save(admin, {
      email: "NEW@osu.edu",
      name: "New",
      role: "STUDENT",
      jobTitle: "Technician",
    });
    expect(newUser.email).toBe("new@osu.edu");
    expect(newUser.jobTitleSource).toBe("MANUAL");
    expect((await users.list(admin)).length).toBe(5);
    expect((await users.options(admin)).length).toBe(5);
  });
  it("matches Entra oid before email, updates renamed email, and never changes roles", async () => {
    process.env.AUTO_PROVISION = "false";
    await users.resolveIdentity({
      oid: "stable-oid",
      email: student.email,
      name: "Updated Student",
    });
    const matched = await users.resolveIdentity({
      oid: "stable-oid",
      email: "changed@osu.edu",
      name: "Updated Student",
    });
    expect(matched.id).toBe(student.id);
    expect(matched.role).toBe("STUDENT");
    expect(matched.jobTitleSource).toBe("MANUAL");
    await expect(
      users.resolveIdentity({
        oid: "other-oid",
        email: "changed@osu.edu",
        name: "Imposter",
      }),
    ).rejects.toThrow();
    await expect(
      users.resolveIdentity({
        oid: "new",
        email: "new-person@osu.edu",
        name: "New",
      }),
    ).rejects.toThrow("provision");
    process.env.AUTO_PROVISION = "true";
    expect(
      (
        await users.resolveIdentity({
          oid: "new",
          email: "new-person@osu.edu",
          name: "New",
        })
      ).role,
    ).toBe("STUDENT");
    await expect(
      users.resolveIdentity({
        oid: "outsider",
        email: "bad@elsewhere.edu",
        name: "Bad",
      }),
    ).rejects.toThrow();
  });
  it("manages divisions and manual membership", async () => {
    const d = await divisions.save(admin, {
      name: "MELD",
      description: "Test",
    });
    await divisions.member(admin, { divisionId: d.id, userId: student.id });
    expect((await divisions.list(admin))[0].members[0].source).toBe("MANUAL");
    await divisions.member(admin, {
      divisionId: d.id,
      userId: student.id,
      remove: true,
    });
    expect((await divisions.list(admin))[0].members).toHaveLength(0);
    await expect(divisions.list(student)).rejects.toThrow();
  });
  it("scopes notification reads and preferences to the actor", async () => {
    const before = await notifications.unreadCount(student);
    expect(before).toBeGreaterThan(0);
    await notifications.markRead(manager);
    expect(await notifications.unreadCount(student)).toBe(before);
    await notifications.markRead(student);
    expect(await notifications.unreadCount(student)).toBe(0);
    await notifications.savePreferences(student, {
      emailComments: false,
      emailReminders: false,
      emailReviews: true,
    });
    expect((await notifications.preferences(student)).emailComments).toBe(
      false,
    );
    expect((await notifications.listMine(student)).length).toBeGreaterThan(0);
  });
  it("creates monthly notifications and reminders idempotently", async () => {
    await notifications.openCurrentPeriod();
    const count = await db.notification.count();
    await notifications.openCurrentPeriod();
    expect(await db.notification.count()).toBe(count);
    await db.reviewPeriod.update({
      where: { id: period.id },
      data: { statusOverride: "OPEN" },
    });
    const now = new Date(+period.dueAt - 3 * 86400000);
    const first = await notifications.sendReminders(now);
    const second = await notifications.sendReminders(now);
    expect(first.created).toBeGreaterThan(0);
    expect(second.created).toBe(0);
  });
  it("retains history and supports ending assignments", async () => {
    expect((await reflections.listMine(student)).length).toBe(1);
    expect(
      (await reflections.listForStudent(otherManager, student.id)).length,
    ).toBe(1);
    const assignments = await mentorship.list(admin, student.id);
    await mentorship.end(admin, assignments[0].id);
    await expect(
      reflections.listForStudent(otherManager, student.id),
    ).rejects.toThrow();
  });
});
