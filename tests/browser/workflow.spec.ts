import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const month = "2001-01";
test.afterAll(async () => {
  await db.quadChartSubmission.deleteMany({
    where: { studentId: "student-5", month },
  });
  await db.user.deleteMany({ where: { email: "browser-test@example.edu" } });
  await db.$disconnect();
});
test("student autosave and submission, manager feedback/review/reopen, admin editing, mobile layout", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function login(id: string) {
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByLabel("Development profile").selectOption(id);
    await page.getByRole("button", { name: "Enter workspace" }).click();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  }
  await login("student-5");
  await page.goto(`/student?month=${month}`);
  await page
    .getByRole("textbox", {
      name: "WHAT YOU WORKED ON THIS MONTH",
      exact: true,
    })
    .fill("Browser verification: inspected a precision fixture.");
  await page
    .getByRole("textbox", { name: "WHAT YOU NEED HELP WITH", exact: true })
    .fill("Review the inspection plan.");
  await page
    .getByRole("textbox", {
      name: "WHAT ARE YOU PLANNING FOR NEXT MONTH",
      exact: true,
    })
    .fill("Validate the prototype.");
  await expect(page.getByRole("status")).toHaveText("All changes saved");
  await page.reload();
  await expect(
    page.getByRole("textbox", {
      name: "WHAT YOU WORKED ON THIS MONTH",
      exact: true,
    }),
  ).toHaveValue("Browser verification: inspected a precision fixture.");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/student-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.screenshot({
    path: "test-results/student-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Submit quad chart" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Confirm submission" }).click();
  await expect(page).toHaveURL(/\/submissions\//);
  const detail = new URL(page.url()).pathname;
  await expect(page.getByText("Submitted", { exact: true })).toBeVisible();
  await expect(page.locator("textarea")).toHaveCount(0);
  await login("manager-1");
  await page.goto(detail);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await login("manager-2");
  await page.screenshot({
    path: "test-results/manager-desktop.png",
    fullPage: true,
  });
  await page.goto(detail);
  await page
    .getByLabel("Add feedback")
    .fill("Let’s review the inspection plan together.");
  await page.getByRole("button", { name: "Post feedback" }).click();
  await expect(
    page.getByText("Let’s review the inspection plan together."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark as reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reopen for editing" }).click();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  await login("student-5");
  await page.goto(detail);
  await expect(
    page.getByText("Let’s review the inspection plan together."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Continue editing" }).click();
  await expect(
    page.getByRole("textbox", {
      name: "WHAT YOU WORKED ON THIS MONTH",
      exact: true,
    }),
  ).toBeEditable();
  await login("admin");
  await page.getByLabel("Full name", { exact: true }).fill("Browser Test");
  await page
    .getByLabel("Email", { exact: true })
    .fill("browser-test@example.edu");
  await page.getByLabel("Assigned manager").selectOption("manager-2");
  await page.getByRole("button", { name: "Save user" }).click();
  await expect(page.getByRole("status")).toHaveText("Browser Test saved.");
  await expect(
    page.getByRole("row").filter({ hasText: "browser-test@example.edu" }),
  ).toContainText("Taylor Chen");
  await page.screenshot({
    path: "test-results/admin-desktop.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
