import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { academicYear, yearLabel } from "../../src/lib/academic-year";
import { monthDates, monthKey } from "../../src/lib/dates";
const db = new PrismaClient();
const ids: string[] = [];
let owner = "",
  studentB = "",
  manager = "",
  outsider = "",
  emptyManager = "",
  viewer = "",
  researcher = "",
  managerName = "",
  reflectionId = "",
  reflectionBId = "",
  currentPeriodId = "",
  goalId = "",
  divAId = "",
  divBId = "";
async function cleanupUsers(userIds: string[], divisionIds: string[] = []) {
  if (userIds.length) {
    const allReflectionIds = (
      await db.reflection.findMany({
        where: {
          OR: [
            { id: { in: [reflectionId, reflectionBId].filter(Boolean) } },
            { studentId: { in: userIds } },
          ],
        },
        select: { id: true },
      })
    ).map((r) => r.id);
    await db.notification.deleteMany({
      where: {
        OR: [
          { userId: { in: userIds } },
          { reflectionId: { in: allReflectionIds } },
        ],
      },
    });
    await db.comment.deleteMany({
      where: {
        reflectionId: { in: allReflectionIds },
        parentId: { not: null },
      },
    });
    await db.comment.deleteMany({
      where: { reflectionId: { in: allReflectionIds } },
    });
    await db.reflectionAttachment.deleteMany({
      where: { reflectionId: { in: allReflectionIds } },
    });
    await db.reflectionReview.deleteMany({
      where: { reflectionId: { in: allReflectionIds } },
    });
    await db.reflectionAnswer.deleteMany({
      where: { reflectionId: { in: allReflectionIds } },
    });
    await db.reflection.deleteMany({
      where: { id: { in: allReflectionIds } },
    });
    await db.studentDevelopment.deleteMany({
      where: { studentId: { in: userIds } },
    });
    await db.divisionMember.deleteMany({ where: { userId: { in: userIds } } });
    await db.mentorAssignment.deleteMany({
      where: {
        OR: [{ studentId: { in: userIds } }, { managerId: { in: userIds } }],
      },
    });
    await db.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { entityId: { in: [...userIds, ...allReflectionIds] } },
        ],
      },
    });
    await db.notificationPreference.deleteMany({
      where: { userId: { in: userIds } },
    });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
  }
  if (divisionIds.length) {
    await db.division.deleteMany({ where: { id: { in: divisionIds } } });
  }
}
async function login(page: Page, id: string) {
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.getByLabel("Preview a workspace").selectOption(id);
  await page
    .getByRole("button", { name: "Continue with demo profile" })
    .click();
  await expect(page).toHaveURL(/dashboard|historical-data/);
}
test.beforeAll(async () => {
  const staleUsers = await db.user.findMany({
    where: { email: { startsWith: "history." } },
    select: { id: true },
  });
  const staleDivs = await db.division.findMany({
    where: { name: { startsWith: "History Team " } },
    select: { id: true },
  });
  if (staleUsers.length || staleDivs.length) {
    await cleanupUsers(
      staleUsers.map((u) => u.id),
      staleDivs.map((d) => d.id),
    );
  }
  const stamp = Date.now();
  for (const role of [
    "STUDENT",
    "STUDENT",
    "MANAGER",
    "MANAGER",
    "MANAGER",
    "MANAGEMENT_ADMIN",
    "RESEARCHER",
  ] as const) {
    const user = await db.user.create({
      data: {
        name: `History ${role} ${ids.length} ${stamp}`,
        email: `history.${stamp}.${ids.length}@osu.edu`,
        role,
        createdAt: new Date(`${academicYear()}-08-01T00:00:00Z`),
      },
    });
    ids.push(user.id);
  }
  [owner, studentB, manager, outsider, emptyManager, viewer, researcher] = ids;
  managerName = `History MANAGER 2 ${stamp}`;
  const divA = await db.division.upsert({
    where: { name: `History Team A ${stamp}` },
    update: {},
    create: { name: `History Team A ${stamp}` },
  });
  const divB = await db.division.upsert({
    where: { name: `History Team B ${stamp}` },
    update: {},
    create: { name: `History Team B ${stamp}` },
  });
  divAId = divA.id;
  divBId = divB.id;
  await db.divisionMember.createMany({
    data: [
      { userId: owner, divisionId: divA.id },
      { userId: studentB, divisionId: divB.id },
    ],
  });
  await db.mentorAssignment.createMany({
    data: [
      { studentId: owner, managerId: manager },
      { studentId: studentB, managerId: outsider },
    ],
  });
  const prior = `${academicYear()}-08`;
  const period = await db.reviewPeriod.upsert({
    where: { month: monthDates(prior).month },
    update: {},
    create: monthDates(prior),
  });
  const curMonth = monthKey();
  const curDates = monthDates(curMonth);
  const curPeriod = await db.reviewPeriod.upsert({
    where: { month: curDates.month },
    update: { statusOverride: "OPEN" },
    create: { ...curDates, status: "OPEN", statusOverride: "OPEN" },
  });
  currentPeriodId = curPeriod.id;
  const prompt = await db.prompt.findFirstOrThrow({
    where: { key: "worked_on" },
  });
  const reflection = await db.reflection.create({
    data: {
      studentId: owner,
      periodId: period.id,
      status: "SUBMITTED",
      submittedAt: new Date(`${prior}-28T12:00:00Z`),
      originalSubmission: [
        {
          key: "worked_on",
          label: "What I worked on",
          body: "Original historical student response",
        },
      ],
      answers: {
        create: {
          promptId: prompt.id,
          promptLabelSnapshot: prompt.label,
          body: "Original historical student response",
        },
      },
      reviewEvents: {
        create: {
          reviewerId: manager,
          reviewerName: "Assigned manager",
          reviewerRole: "MANAGER",
          status: "REVIEWED",
        },
      },
    },
  });
  reflectionId = reflection.id;
  const reflectionB = await db.reflection.create({
    data: {
      studentId: studentB,
      periodId: curPeriod.id,
      status: "SUBMITTED",
      submittedAt: new Date(),
      originalSubmission: [
        {
          key: "worked_on",
          label: "What I worked on",
          body: "Team B confidential response",
        },
      ],
      answers: {
        create: {
          promptId: prompt.id,
          promptLabelSnapshot: prompt.label,
          body: "Team B confidential response",
        },
      },
    },
  });
  reflectionBId = reflectionB.id;
});
test.afterAll(async () => {
  await cleanupUsers(ids, [divAId, divBId].filter(Boolean));
  await db.$disconnect();
});

test("signed-in history, protected direct links, persisted photos and research export", async ({
  page,
}) => {
  await login(page, owner);
  // 1. Quad Chart image attachment: multiple upload, preview, remove one, reload persistence, submit
  await page.getByRole("link", { name: "This month", exact: true }).click();
  await page
    .getByLabel("What I worked on", { exact: true })
    .fill("Connected quad upload check.");
  const quadPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  await page.getByLabel("Attach images").setInputFiles([
    { name: "quad-remove-me.png", mimeType: "image/png", buffer: quadPng },
    { name: "quad-keep-me.png", mimeType: "image/png", buffer: quadPng },
  ]);
  await expect(page.getByAltText("quad-remove-me.png")).toBeVisible();
  await expect(page.getByAltText("quad-keep-me.png")).toBeVisible();
  await page.getByRole("button", { name: "Remove quad-remove-me.png" }).click();
  await expect(page.getByAltText("quad-remove-me.png")).toHaveCount(0);
  await expect(
    page.getByRole("status").filter({ hasText: /^Saved/ }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByAltText("quad-keep-me.png")).toBeVisible();
  await expect(page.getByAltText("quad-remove-me.png")).toHaveCount(0);
  await page.getByRole("button", { name: "Submit reflection", exact: true }).click();
  await expect(
    page.getByText("Your reflection is submitted.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Goal setting", exact: true }).click();
  await page.getByRole("button", { name: "New SMART goal" }).click();
  await expect(page.getByLabel("Academic year")).toHaveValue(
    String(academicYear()),
  );
  await page.getByLabel("Specific goal").fill("Connected photo goal");
  await page.getByLabel("Measurable outcome").fill("Complete five trials");
  await page.getByLabel("Attainable plan").fill("Use lab time");
  await page.getByLabel("Relevance", { exact: true }).fill("Improve skills");
  await page.getByRole("button", { name: "Save goal", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("All changes saved");
  await page.getByLabel("New progress note").fill("Connected note persists");
  await page
    .getByLabel("Attach photos")
    .setInputFiles({
      name: "private-trial.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
        "base64",
      ),
    });
  await page.getByRole("button", { name: "Save progress note" }).click();
  await expect(page.getByRole("status")).toHaveText("All changes saved");
  await page.reload();
  await expect(page.getByAltText("private-trial.png")).toBeVisible();
  await expect(
    page.getByText("Connected note persists", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Historical Data", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Performance evaluations", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Connected photo goal", exact: true })
    .click();
  goalId = page.url().split("/").at(-1)!;
  await expect(page.locator(".prism-history-detail article")).toContainText(
    yearLabel(academicYear()),
  );
  await expect(page.locator(".prism-history-detail aside")).toContainText(
    "Connected note persists",
  );
  await page.screenshot({
    path: "reports/prism-connected-goal.png",
    fullPage: true,
  });
  await login(page, manager);
  // Manager 1 sees Team A (owner) ONLY, never Team B (studentB)
  await expect(page.locator("body")).toContainText("History STUDENT 0");
  await expect(page.locator("body")).not.toContainText("History STUDENT 1");
  await page.goto(`/team/${owner}/${currentPeriodId}`);
  await expect(page.getByAltText("quad-keep-me.png")).toBeVisible();
  await page.goto(`/historical-data/${owner}/goals/${goalId}`);
  await expect(page.getByAltText("private-trial.png")).toBeVisible();
  await page.goto(`/historical-data/${owner}/quads/${academicYear()}-08`);
  await expect(page.locator(".prism-history-detail article")).toContainText(
    "Original historical student response",
  );
  await expect(page.locator(".prism-history-detail aside")).toContainText(
    "Assigned manager",
  );
  // Direct URL denial for Manager 1 opening Team B student
  await page.goto(`/team/${studentB}`);
  await expect(page.locator("body")).not.toContainText("History STUDENT 1");
  await page.goto(`/reflection/${reflectionBId}`);
  await expect(page.locator("body")).not.toContainText(
    "Team B confidential response",
  );
  await page.goto(`/development/goals?student=${studentB}`);
  await expect(page.locator("body")).not.toContainText("History STUDENT 1");

  await login(page, outsider);
  // Manager 2 sees Team B (studentB) ONLY, never Team A (owner)
  await expect(page.locator("body")).toContainText("History STUDENT 1");
  await expect(page.locator("body")).not.toContainText("History STUDENT 0");
  await page.goto(`/team/${owner}/${currentPeriodId}`);
  await expect(page.getByAltText("quad-keep-me.png")).toHaveCount(0);
  await page.goto(`/historical-data/${owner}/goals/${goalId}`);
  await expect(page.getByAltText("private-trial.png")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    "Connected note persists",
  );
  await page.goto(`/historical-data/${owner}/quads/${academicYear()}-08`);
  await expect(page.locator("body")).not.toContainText(
    "Original historical student response",
  );

  // Unassigned Manager 3 sees clean empty state across workspace
  await login(page, emptyManager);
  await expect(
    page.getByRole("heading", { name: "No students assigned yet." }),
  ).toBeVisible();
  await page.goto("/development/goals");
  await expect(
    page.getByRole("heading", { name: "No students assigned yet." }),
  ).toBeVisible();

  await login(page, viewer);
  await expect(
    page.getByRole("heading", { name: "Organization progression" }),
  ).toBeVisible();
  await page
    .getByLabel("Manager", { exact: true })
    .selectOption(managerName);
  await expect(
    page.getByText("1 students in this group.", { exact: false }),
  ).toBeVisible();
  expect(
    (
      await page.request.get(
        `/api/research/export?year=${academicYear()}&feature=goals`,
      )
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.get(`/api/research/analytics?year=${academicYear()}`)
    ).status(),
  ).toBe(403);

  await login(page, researcher);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(
    page.getByRole("heading", { name: /Cohort progression/i }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Connected photo goal");
  await expect(page.locator("body")).not.toContainText("History STUDENT");
  await expect(page.locator("body")).not.toContainText("quad-keep-me");
  const analyticsResp = await page.request.get(
    `/api/research/analytics?year=${academicYear()}`,
  );
  expect(analyticsResp.status()).toBe(200);
  const analyticsJson = await analyticsResp.text();
  expect(analyticsJson).not.toMatch(
    /Connected|private-trial|quad-keep-me|data:image|History STUDENT|History MANAGER|Team B confidential/,
  );
  await page.getByRole("link", { name: "Historical Data", exact: true }).click();
  await page.getByLabel("Feature").selectOption("goals");
  await page.getByRole("button", { name: "Preview data" }).click();
  await expect(page).toHaveURL(/feature=goals/);
  await expect(page.locator("body")).not.toContainText("Connected photo goal");
  await expect(page.locator("body")).not.toContainText("History STUDENT");
  const response = await page.request.get(
    `/api/research/export?year=${academicYear()}&feature=goals`,
  );
  expect(response.status()).toBe(200);
  const csv = await response.text();
  expect(csv).not.toMatch(
    /Connected|private-trial|quad-keep-me|data:image|History STUDENT/,
  );
  await expect(page.locator("tbody tr")).toHaveCount(
    csv.split("\r\n").length - 1,
  );
  await page.goto(`/historical-data/${owner}/goals/${goalId}`);
  await expect(page.locator("body")).not.toContainText(
    "Connected note persists",
  );
  await page.goto(`/reflection/${reflectionId}`);
  await expect(page.locator("body")).not.toContainText(
    "Original historical student response",
  );
});
