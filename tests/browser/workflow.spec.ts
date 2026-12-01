import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
let studentId: string;
const email = "browser.workflow@osu.edu";
async function login(page: Page, name: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Preview a workspace").selectOption({ label: name });
  await page
    .getByRole("button", { name: "Continue with demo profile" })
    .click();
  await expect(page).toHaveURL(/\/dashboard/);
}
async function logout(page: Page) {
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in/);
}
test.beforeAll(async () => {
  const previous = await db.user.findUnique({ where: { email } });
  if (previous) {
    studentId = previous.id;
    await cleanupFixtures();
  }
  studentId = (
    await db.user.create({
      data: {
        name: "Browser Workflow Student",
        email,
        jobTitle: "Student Technician",
        jobTitleSource: "MANUAL",
      },
    })
  ).id;
});
async function cleanupFixtures() {
  if (studentId) {
    const ids = (
      await db.reflection.findMany({
        where: { studentId },
        select: { id: true },
      })
    ).map((r) => r.id);
    const comments = await db.comment.findMany({
      where: { reflectionId: { in: ids } },
      select: { id: true },
    });
    const assignmentIds = (
      await db.mentorAssignment.findMany({
        where: { studentId },
        select: { id: true },
      })
    ).map((a) => a.id);
    await db.notification.deleteMany({
      where: { OR: [{ userId: studentId }, { reflectionId: { in: ids } }] },
    });
    await db.comment.deleteMany({
      where: { reflectionId: { in: ids }, parentId: { not: null } },
    });
    await db.comment.deleteMany({ where: { reflectionId: { in: ids } } });
    await db.reflectionAnswer.deleteMany({
      where: { reflectionId: { in: ids } },
    });
    await db.reflectionReview.deleteMany({
      where: { reflectionId: { in: ids } },
    });
    await db.reflection.deleteMany({ where: { studentId } });
    await db.mentorAssignment.deleteMany({ where: { studentId } });
    await db.notificationPreference.deleteMany({
      where: { userId: studentId },
    });
    await db.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: studentId },
          {
            entityId: {
              in: [
                ...ids,
                ...comments.map((c) => c.id),
                ...assignmentIds,
                studentId,
              ],
            },
          },
        ],
      },
    });
    await db.user.delete({ where: { id: studentId } });
  }
  const prompt = await db.prompt.findUnique({
    where: { key: "browser_fifth_prompt" },
  });
  if (prompt) {
    await db.auditLog.deleteMany({ where: { entityId: prompt.id } });
    await db.prompt.delete({ where: { id: prompt.id } });
  }
  await db.$disconnect();
}
test.afterAll(cleanupFixtures);
test("admin assignment → student autosave/submit → private manager review → student feedback", async ({
  page,
}) => {
  await login(page, "Morgan Hayes · admin");
  await page.getByRole("link", { name: "Assignments", exact: true }).click();
  await page
    .getByRole("button", { name: "Assign mentor", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Assign a mentor" });
  await dialog.getByLabel("Student", { exact: true }).selectOption(studentId);
  await dialog
    .getByLabel("Manager", { exact: true })
    .selectOption({ label: "Jordan Ellis" });
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("row").filter({ hasText: "Browser Workflow Student" }),
  ).toContainText("Jordan Ellis");
  await logout(page);
  await login(page, "Browser Workflow Student · student");
  await page.getByRole("link", { name: "This month", exact: true }).click();
  await page
    .getByLabel("What I worked on", { exact: true })
    .fill("Browser verification: completed a useful manufacturing experiment.");
  await expect(
    page.getByRole("status").filter({ hasText: /^Saved/ }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByLabel("What I worked on", { exact: true }),
  ).toHaveValue(/manufacturing experiment/);
  await page
    .getByRole("button", { name: "Submit reflection", exact: true })
    .click();
  await expect(
    page.getByText("Your reflection is submitted.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit reflection" }).click();
  await page
    .getByLabel("What I learned", { exact: true })
    .fill("Document measurements while the setup is fresh.");
  await expect(
    page.getByRole("status").filter({ hasText: /^Saved/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Submit reflection", exact: true })
    .click();
  await expect(
    page.getByText("Your reflection is submitted.", { exact: false }),
  ).toBeVisible();
  const reflection = await db.reflection.findFirstOrThrow({
    where: { studentId },
  });
  await logout(page);
  await login(page, "Jordan Ellis · manager");
  await page.goto(`/team/${studentId}/${reflection.periodId}`);
  await page
    .getByLabel("Comment on reflection", { exact: true })
    .fill("Shared encouragement from your mentor.");
  await page
    .locator(".discussion.card")
    .getByRole("button", { name: "Post comment" })
    .click();
  await expect(
    page.getByText("Shared encouragement from your mentor.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Comment on reflection", { exact: true }),
  ).toHaveValue("");
  await page
    .locator(".discussion.card")
    .getByLabel("Comment visibility")
    .selectOption("MANAGER_ONLY");
  await page
    .getByLabel("Comment on reflection", { exact: true })
    .fill("PRIVATE-BROWSER-NOTE-8675309");
  await page
    .locator(".discussion.card")
    .getByRole("button", { name: "Post comment" })
    .click();
  await expect(
    page.getByText("PRIVATE-BROWSER-NOTE-8675309", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mark reviewed", exact: true })
    .click();
  await expect(
    page.locator(".reflection-profile").getByText("Reviewed", { exact: true }),
  ).toBeVisible();
  await logout(page);
  await login(page, "Browser Workflow Student · student");
  await page.goto(`/reflections/${reflection.periodId}`);
  await expect(
    page.getByText("Shared encouragement from your mentor.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("PRIVATE-BROWSER-NOTE-8675309")).toHaveCount(0);
  expect(await page.content()).not.toContain("PRIVATE-BROWSER-NOTE-8675309");
  await expect(
    page.getByRole("button", { name: "Edit reflection" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Users", exact: true }),
  ).toHaveCount(0);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await page.screenshot({
    path: "reports/student-reviewed-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "reports/student-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByRole("link", { name: "View history" }).click();
  await expect(
    page.getByRole("heading", { name: "Every month tells a story." }),
  ).toBeVisible();
});
test("admin can add a fifth prompt and students see it without a code change", async ({
  page,
}) => {
  await login(page, "Morgan Hayes · admin");
  await page.goto("/admin/prompts");
  await page.getByRole("button", { name: "Add prompt", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add a reflection prompt" });
  await dialog.getByLabel("Stable key").fill("browser_fifth_prompt");
  await dialog
    .getByLabel("Question", { exact: true })
    .fill("What made you proud?");
  await dialog.getByLabel("Help text").fill("A fifth dynamic question.");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).not.toBeVisible();
  await logout(page);
  await login(page, "Alex Rivera · student");
  await page.goto("/reflections");
  await expect(
    page.getByLabel("What made you proud?", { exact: true }),
  ).toBeVisible();
  expect(await page.locator(".quad-card").count()).toBe(5);
  await page.screenshot({
    path: "reports/five-prompts-desktop.png",
    fullPage: true,
  });
  await logout(page);
  await login(page, "Morgan Hayes · admin");
  await page.goto("/admin/prompts");
  const row = page
    .locator(".prompt-row")
    .filter({ hasText: "What made you proud?" });
  await row.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page
    .getByRole("dialog", { name: "Edit reflection prompt" })
    .filter({ visible: true });
  await edit.getByLabel("Status", { exact: true }).selectOption("false");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).not.toBeVisible();
  await logout(page);
  await login(page, "Alex Rivera · student");
  await page.screenshot({
    path: "reports/dashboard-desktop.png",
    fullPage: true,
  });
  await page.goto("/reflections");
  await expect(page.locator(".quad-card")).toHaveCount(4);
  await page.screenshot({
    path: "reports/quad-editor-desktop.png",
    fullPage: true,
  });
});
