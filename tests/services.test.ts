import * as development from "../src/modules/development/service";
import { emptyDevelopment } from "../src/modules/development/schema";
import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import EmbeddedPostgres from "embedded-postgres";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve, sep } from "node:path";
import { tmpdir } from "node:os";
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
const queryMetrics = vi.hoisted(() => ({ count: 0 }));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => Promise<unknown>) => async () =>
    JSON.parse(JSON.stringify(await fn())),
}));
vi.mock("../src/lib/db", async () => {
  const { PrismaClient } = await import("@prisma/client");
  const client = new PrismaClient({
    log: [{ level: "query", emit: "event" }],
    datasourceUrl:
      "postgresql://postgres:postgres@127.0.0.1:5434/test?connection_limit=1",
  });
  client.$on("query", () => {
    queryMetrics.count++;
  });
  return { db: client };
});
let database: EmbeddedPostgres,
  databaseDir: string,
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
  const base = resolve(tmpdir(), "cdme-tests");
  await mkdir(base, { recursive: true });
  databaseDir = await mkdtemp(resolve(base, "test-postgres-"));
  if (!databaseDir.startsWith(base + sep))
    throw new Error("Unsafe test database path");
  database = new EmbeddedPostgres({
    databaseDir,
    user: "postgres",
    password: "postgres",
    port: 5434,
    persistent: true,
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
  await client.query(
    readFileSync(
      "prisma/migrations/20261130000000_prism_history/migration.sql",
      "utf8",
    ),
  );
  await client.query(
    readFileSync(
      "prisma/migrations/20261201000000_quad_attachments/migration.sql",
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
  const base = resolve(tmpdir(), "cdme-tests");
  if (databaseDir && databaseDir.startsWith(base + sep))
    await rm(databaseDir, {
      recursive: true,
      force: true,
      maxRetries: 20,
      retryDelay: 250,
    });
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
  it("lets admins backfill a closed period without granting students historical edit access", async () => {
    const past = await db.reviewPeriod.create({
      data: { ...monthDates("2000-01"), statusOverride: "CLOSED" },
    });
    await expect(
      reflections.createBackfill(manager, student.id, past.id),
    ).rejects.toThrow();
    const created = await reflections.createBackfill(
      admin,
      student.id,
      past.id,
    );
    const row = await reflections.get(admin, created.id);
    await reflections.submit(admin, {
      reflectionId: row.id,
      version: row.version,
      answers: [
        {
          promptId: prompt.id,
          body: "An administrator entered this historical reflection.",
        },
      ],
    });
    const saved = await reflections.get(student, row.id);
    expect(saved.status).toBe("SUBMITTED");
    await expect(
      reflections.saveDraft(student, {
        reflectionId: row.id,
        version: saved.version,
        answers: [],
      }),
    ).rejects.toThrow();
  });
  it("keeps team and history lists bounded with 50 students across 24 months", async () => {
    await db.user.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        name: `Load sample ${i}`,
        email: `load-${i}@osu.edu`,
        role: "STUDENT" as const,
      })),
    });
    const people = await db.user.findMany({
      where: { email: { startsWith: "load-" } },
    });
    await db.mentorAssignment.createMany({
      data: people.map((p) => ({ studentId: p.id, managerId: manager.id })),
    });
    const months: ReviewPeriod[] = [];
    const [year, month] = monthKey().split("-").map(Number);
    for (let offset = 0; offset < 24; offset++) {
      const dates = monthDates(
        new Date(Date.UTC(year, month - 1 - offset, 15))
          .toISOString()
          .slice(0, 7),
      );
      months.push(
        await db.reviewPeriod.upsert({
          where: { month: dates.month },
          update: {},
          create: dates,
        }),
      );
    }
    await db.reflection.createMany({
      data: people.flatMap((p) =>
        months.map((m) => ({
          studentId: p.id,
          periodId: m.id,
          status: "SUBMITTED" as const,
          submittedAt: m.dueAt,
        })),
      ),
    });
    const rows = await db.reflection.findMany({
      where: { studentId: { in: people.map((p) => p.id) } },
      select: { id: true },
    });
    const active = await db.prompt.findMany({
      where: { isActive: true },
      take: 4,
    });
    await db.reflectionAnswer.createMany({
      data: rows.flatMap((r) =>
        active.map((p) => ({
          reflectionId: r.id,
          promptId: p.id,
          promptLabelSnapshot: p.label,
          body: "Representative engineering reflection. ".repeat(20),
        })),
      ),
    });
    queryMetrics.count = 0;
    const started = performance.now();
    const team = await mentorship.listMentees(manager, months[0].id);
    const teamMs = performance.now() - started;
    expect(queryMetrics.count).toBe(1);
    queryMetrics.count = 0;
    const historyStart = performance.now();
    const history = await reflections.listMine(people[0]);
    const historyMs = performance.now() - historyStart;
    expect(queryMetrics.count).toBe(1);
    expect(team).toHaveLength(31);
    expect(history).toHaveLength(13);
    expect(history[0].answers).toHaveLength(4);
    console.log(
      `50 × 24 PostgreSQL fixture: team query ${teamMs.toFixed(0)} ms; history query ${historyMs.toFixed(0)} ms. Lists include one extra row for pagination.`,
    );
  });
  it("validates CSV imports before writing and preserves existing records on repeat imports", async () => {
    for (const [key, label] of [
      ["need_help", "What I need help with"],
      ["next_month", "What I?m planning for next month"],
      ["learned", "What I learned"],
    ])
      await db.prompt.upsert({
        where: { key },
        update: {},
        create: { key, label, sortOrder: 10 },
      });
    // A CLI subprocess receives only the isolated test database connection.
    const file = resolve(databaseDir, "import-fixture.csv");
    const header = "Email,Name,Month,Job Title,What I worked on\n";
    const row =
      "import.test@osu.edu,Import Student,1999-01,Research Assistant,A historical experiment\n";
    await writeFile(file, header + row);
    const run = (...args: string[]) =>
      promisify(execFile)(
        process.execPath,
        ["--import", "tsx", "scripts/import-smartsheet.ts", file, ...args],
        {
          env: {
            ...process.env,
            DATABASE_URL:
              "postgresql://postgres:postgres@127.0.0.1:5434/test?connection_limit=1",
          },
        },
      );
    expect((await run()).stdout).toContain("Validated 1 rows");
    expect(
      await db.user.findUnique({ where: { email: "import.test@osu.edu" } }),
    ).toBeNull();
    expect((await run("--apply")).stdout).toContain("Imported 1");
    expect((await run("--apply")).stdout).toContain("Imported 0; skipped 1");
    const imported = await db.user.findUniqueOrThrow({
      where: { email: "import.test@osu.edu" },
      include: { reflections: { include: { answers: true } } },
    });
    expect(imported.jobTitleSource).toBe("IMPORT");
    expect(imported.reflections).toHaveLength(1);
    expect(
      imported.reflections[0].answers.some(
        (a) => a.body === "A historical experiment",
      ),
    ).toBe(true);
    await writeFile(file, header + row + row);
    await expect(run("--apply")).rejects.toThrow("Duplicate email/month");
    expect(
      await db.reflection.count({ where: { studentId: imported.id } }),
    ).toBe(1);
  }, 90000);
});

describe.sequential("PRISM development authorization and persistence", () => {
  it("enforces live scopes, preserves originals, stores note photos, and anonymizes all research output", async () => {
    const owner = await db.user.create({
      data: {
        name: "Private Student",
        email: "private.history@osu.edu",
        role: "STUDENT",
      },
    });
    const mentor = await db.user.create({
      data: {
        name: "Assigned Mentor",
        email: "assigned.history@osu.edu",
        role: "MANAGER",
      },
    });
    const outsider = await db.user.create({
      data: {
        name: "Other Mentor",
        email: "other.history@osu.edu",
        role: "MANAGER",
      },
    });
    const viewer = await db.user.create({
      data: {
        name: "Viewer",
        email: "viewer.history@osu.edu",
        role: "MANAGEMENT_ADMIN",
      },
    });
    const researcher = await db.user.create({
      data: {
        name: "Researcher",
        email: "researcher.history@osu.edu",
        role: "RESEARCHER",
      },
    });
    const assignment = await db.mentorAssignment.create({
      data: { studentId: owner.id, managerId: mentor.id },
    });
    let state = emptyDevelopment();
    state.goals.push({
      id: "goal-history",
      title: "Private student's goal",
      measure: "Build 5 samples",
      attainable: "Use lab hours",
      relevant: "Learn inspection",
      due: "2027-05-01",
      academicYear: 2026,
      progress: 0,
      notes: "",
      milestones: "Prototype\nValidate",
    });
    let saved = await development.saveDevelopment(owner, owner.id, 0, state);
    state = saved.data;
    const original = state.goals[0].original;
    state.goals[0].due = "2028-01-01";
    state.goals[0].progress = 75;
    const photo =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    state.goals[0].progressNotes = [
      {
        id: "note1",
        at: "2026-11-01T00:00:00.000Z",
        text: "Private progress note",
        photos: [{ id: "photo1", name: "Private Student.png", data: photo }],
      },
    ];
    saved = await development.saveDevelopment(
      owner,
      owner.id,
      saved.version,
      state,
    );
    state = saved.data;
    const history = await development.historicalRecord(
      mentor,
      owner.id,
      "goals",
      "goal-history",
    );
    expect(history.goals[0].original).toEqual(original);
    expect(history.goals[0].academicYear).toBe(2026);
    expect(history.goals[0].progressNotes?.[0].photos[0].data).toBe(photo);
    expect(history.goals[0].reviews).toEqual([]);
    await expect(
      development.historicalRecord(outsider, owner.id, "goals", "goal-history"),
    ).rejects.toThrow();
    await expect(development.workspace(researcher, owner.id)).rejects.toThrow();
    await expect(
      development.historicalRecord(
        researcher,
        owner.id,
        "goals",
        "goal-history",
      ),
    ).rejects.toThrow();
    expect(
      (await development.workspace(viewer, owner.id)).students,
    ).toHaveLength(1);
    await expect(
      development.saveDevelopment(viewer, owner.id, saved.version, state),
    ).rejects.toThrow();
    await expect(
      development.saveDevelopment(researcher, owner.id, saved.version, state),
    ).rejects.toThrow();
    await expect(
      development.research(owner, { year: 2026, feature: "goals" }),
    ).rejects.toThrow();
    state.goals[0].reviews = [
      {
        reviewer: "Forged name",
        role: "Admin",
        status: "Approved",
        at: "2000-01-01T00:00:00.000Z",
        comment: "Private reviewer comment",
      },
    ];
    saved = await development.saveDevelopment(
      mentor,
      owner.id,
      saved.version,
      state,
    );
    state = saved.data;
    expect(state.goals[0].reviews?.[0]).toMatchObject({
      reviewer: mentor.name,
      role: "Manager",
    });
    state.selfAssessments["2026-11"] = {
      ratings: [4, 3, 4, 5],
      submittedAt: new Date().toISOString(),
      comments: "Private student comments",
    };
    saved = await development.saveDevelopment(
      owner,
      owner.id,
      saved.version,
      state,
    );
    state = saved.data;
    state.evaluations.push({
      id: "eval1",
      period: "2026-11",
      publishedAt: new Date().toISOString(),
      reviewer: "forged",
      ratings: [3, 4, 3, 4],
      strengths: "Private strengths",
      improvement: "Private feedback",
      nextSteps: "Private next steps",
      accomplishments: "forged",
      goals: [],
    });
    saved = await development.saveDevelopment(
      mentor,
      owner.id,
      saved.version,
      state,
    );
    state = saved.data;
    expect(state.evaluations[0]).toMatchObject({
      academicYear: 2026,
      reviewer: mentor.name,
      selfAssessment: {
        comments: "Private student comments",
        ratings: [4, 3, 4, 5],
      },
    });
    const research = await development.research(researcher, {
      year: 2026,
      feature: "goals",
    });
    expect(research.rows).toContainEqual(
      expect.objectContaining({ "Progress percent": 75 }),
    );
    for (const feature of ["goals", "quads", "evaluations"]) {
      const output = await development.research(researcher, {
        year: 2026,
        feature,
      });
      expect(JSON.stringify(output)).not.toMatch(
        /Private|osu.edu|data:image|goal-history|photo1/,
      );
    }
    await expect(
      development.saveDevelopment(owner, owner.id, 0, state),
    ).rejects.toThrow("another session");
    const tampered = structuredClone(state);
    tampered.goals[0].progressNotes![0].text = "overwrite";
    await expect(
      development.saveDevelopment(owner, owner.id, saved.version, tampered),
    ).rejects.toThrow("cannot be overwritten");
    const changedEval = structuredClone(state);
    changedEval.evaluations[0].selfAssessment!.ratings[0] = 1;
    await expect(
      development.saveDevelopment(mentor, owner.id, saved.version, changedEval),
    ).rejects.toThrow();
    await db.mentorAssignment.update({
      where: { id: assignment.id },
      data: { endDate: new Date() },
    });
    await expect(development.workspace(mentor, owner.id)).rejects.toThrow();
    // A stale actor object cannot retain a role after revocation.
    await db.user.update({
      where: { id: viewer.id },
      data: { role: "RESEARCHER" },
    });
    await expect(development.workspace(viewer, owner.id)).rejects.toThrow();
  });
});
