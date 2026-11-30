import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { academicYear, yearLabel } from "../../src/lib/academic-year";
import { monthDates } from "../../src/lib/dates";
const db = new PrismaClient();
const ids: string[] = [];
let owner = "",
  manager = "",
  outsider = "",
  viewer = "",
  researcher = "",
  reflectionId = "",
  goalId = "";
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
  for (const role of [
    "STUDENT",
    "MANAGER",
    "MANAGER",
    "MANAGEMENT_ADMIN",
    "RESEARCHER",
  ] as const) {
    const user = await db.user.create({
      data: {
        name: `History ${role} ${ids.length}`,
        email: `history.${Date.now()}.${ids.length}@osu.edu`,
        role,
        createdAt: new Date(`${academicYear()}-08-01T00:00:00Z`),
      },
    });
    ids.push(user.id);
  }
  [owner, manager, outsider, viewer, researcher] = ids;
  await db.mentorAssignment.create({
    data: { studentId: owner, managerId: manager },
  });
  const prior = `${academicYear()}-08`;
  const period = await db.reviewPeriod.upsert({
    where: { month: monthDates(prior).month },
    update: {},
    create: monthDates(prior),
  });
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
});
test.afterAll(async () => {
  await db.reflectionReview.deleteMany({ where: { reflectionId } });
  await db.reflectionAnswer.deleteMany({ where: { reflectionId } });
  await db.reflection.deleteMany({ where: { id: reflectionId } });
  await db.studentDevelopment.deleteMany({ where: { studentId: { in: ids } } });
  await db.mentorAssignment.deleteMany({ where: { studentId: { in: ids } } });
  await db.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await db.notification.deleteMany({ where: { userId: { in: ids } } });
  await db.notificationPreference.deleteMany({
    where: { userId: { in: ids } },
  });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

test("signed-in history, protected direct links, persisted photos and research export", async ({
  page,
}) => {
  await login(page, owner);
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
  await page.goto(`/historical-data/${owner}/goals/${goalId}`);
  await expect(page.getByAltText("private-trial.png")).toBeVisible();
  await page.goto(`/historical-data/${owner}/quads/${academicYear()}-08`);
  await expect(page.locator(".prism-history-detail article")).toContainText(
    "Original historical student response",
  );
  await expect(page.locator(".prism-history-detail aside")).toContainText(
    "Assigned manager",
  );
  await login(page, outsider);
  await page.goto(`/historical-data/${owner}/goals/${goalId}`);
  await expect(page.getByAltText("private-trial.png")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    "Connected note persists",
  );
  await page.goto(`/historical-data/${owner}/quads/${academicYear()}-08`);
  await expect(page.locator("body")).not.toContainText(
    "Original historical student response",
  );
  await login(page, viewer);
  await expect(
    page.getByRole("heading", { name: "Organization progression" }),
  ).toBeVisible();
  await page
    .getByLabel("Manager", { exact: true })
    .selectOption("History MANAGER 1");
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
  await login(page, researcher);
  await page.getByLabel("Feature").selectOption("goals");
  await page.getByRole("button", { name: "Preview data" }).click();
  await expect(page.locator("body")).not.toContainText("Connected photo goal");
  await expect(page.locator("body")).not.toContainText("History STUDENT");
  const response = await page.request.get(
    `/api/research/export?year=${academicYear()}&feature=goals`,
  );
  expect(response.status()).toBe(200);
  const csv = await response.text();
  expect(csv).not.toMatch(/Connected|private-trial|data:image|History STUDENT/);
  expect(csv.split("\r\n").length - 1).toBe(
    await page.locator("tbody tr").count(),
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
