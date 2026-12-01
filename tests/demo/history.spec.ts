import { test, expect } from "@playwright/test";
import {
  createDemoData,
  monthLabel,
  STORAGE_KEY,
} from "../../src/components/demo/data";
import { academicYear, yearLabel } from "../../src/lib/academic-year";
import { researchCsv, researchRows } from "../../src/lib/prism-reporting";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
const image = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);

test("historical layout, academic-year goal, note photos, and no substituted evaluation", async ({
  page,
}) => {
  const data = createDemoData(),
    year = academicYear();
  const prior = `${year}-08`;
  const s = data.students[0];
  s.quads[prior] = {
    ...Object.values(s.quads)[0],
    status: "Submitted",
    submittedAt: `${prior}-28T12:00:00.000Z`,
    reviews: [
      {
        reviewer: "Jordan Ellis",
        role: "Manager",
        at: `${prior}-28T16:00:00.000Z`,
        status: "Approved",
        comment: "Dated manager review",
      },
    ],
  };
  s.evaluations.push({
    id: "old-eval",
    period: `${year - 1}-09`,
    academicYear: year - 1,
    reviewer: "Jordan Ellis",
    publishedAt: `${year - 1}-09-28T12:00:00.000Z`,
    ratings: [4, 4, 4, 4],
    strengths: "Older evaluation only",
    improvement: "Practice",
    nextSteps: "Present",
    accomplishments: "Trial",
    goals: [],
  });
  await page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(data));
    },
    { key: STORAGE_KEY, data },
  );
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Demo navigation" });
  await nav.getByRole("button", { name: "Quad charts", exact: true }).click();
  await expect(page.locator(".prism-quad-grid textarea")).toHaveCount(4);
  await nav.getByRole("button", { name: "Historical Data" }).click();
  await expect(page.getByLabel("Academic year")).toHaveValue(String(year));
  await expect(
    page.getByRole("heading", { name: "Performance evaluations", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: monthLabel(prior), exact: true })
    .click();
  await expect(page.locator(".prism-history-detail article")).toContainText(
    "Work this month",
  );
  await expect(page.locator(".prism-history-detail article")).toContainText(
    s.quads[prior].accomplishments,
  );
  await expect(page.locator(".prism-history-detail aside")).toContainText(
    "Dated manager review",
  );
  await expect(page.locator(".prism-history-detail aside")).toContainText(
    "No review recorded",
  );
  await expect(page.locator(".prism-history-detail textarea")).toHaveCount(0);
  await page.screenshot({
    path: "reports/prism-historical-detail.png",
    fullPage: true,
  });
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  await nav.getByRole("button", { name: "Goal setting", exact: true }).click();
  await page.getByRole("button", { name: "New SMART goal" }).click();
  await expect(page.getByLabel("Academic year")).toHaveValue(String(year));
  await page.getByLabel("Specific goal").fill("Photo progress goal");
  await page.getByLabel("Measurable outcome").fill("Complete 5 trials");
  await page.getByLabel("Attainable plan").fill("Use the lab");
  await page.getByLabel("Relevance", { exact: true }).fill("Learn inspection");
  await page
    .getByLabel("Milestones", { exact: true })
    .fill("Trial one\nValidation");
  await page.getByLabel("Target date").fill(`${year + 2}-05-01`);
  await page.getByRole("button", { name: "Save goal", exact: true }).click();
  const goal = page
    .getByRole("article")
    .filter({
      has: page.getByRole("heading", {
        name: "Photo progress goal",
        exact: true,
      }),
    });
  await expect(goal).toContainText(yearLabel(year));
  await goal.getByLabel("New progress note").fill("Completed first trial");
  await goal
    .getByLabel("Attach photos")
    .setInputFiles({ name: "trial.png", mimeType: "image/png", buffer: image });
  await expect(
    goal.getByRole("button", { name: "Remove trial.png" }),
  ).toBeVisible();
  await goal.getByRole("button", { name: "Remove trial.png" }).click();
  await expect(goal.getByAltText("trial.png")).toHaveCount(0);
  await goal
    .getByLabel("Attach photos")
    .setInputFiles({ name: "trial.png", mimeType: "image/png", buffer: image });
  await goal.getByRole("button", { name: "Save progress note" }).click();
  await page.reload();
  await nav.getByRole("button", { name: "Historical Data" }).click();
  await page
    .getByRole("button", { name: "Photo progress goal", exact: true })
    .click();
  await expect(page.locator(".prism-history-detail article")).toContainText(
    yearLabel(year),
  );
  await expect(page.locator(".prism-history-detail aside")).toContainText(
    "Completed first trial",
  );
  await page.getByRole("button", { name: "Enlarge trial.png" }).click();
  await expect(
    page.getByRole("dialog", { name: "Progress photo" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close photo" }).click();
  await page.screenshot({
    path: "reports/prism-goal-history.png",
    fullPage: true,
  });
});

test("management filters share a cohort and researcher CSV matches its anonymous preview", async ({
  page,
}) => {
  const data = createDemoData(),
    year = academicYear();
  data.students[1].mentor = "Taylor Chen";
  await page.addInitScript(
    ({ key, data }) => localStorage.setItem(key, JSON.stringify(data)),
    { key: STORAGE_KEY, data },
  );
  await page.goto("/");
  await page.getByLabel("View as").selectOption("management");
  await page.getByLabel("Manager", { exact: true }).selectOption("Taylor Chen");
  await expect(
    page.getByText("1 students in this group.", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("1 of 1 goals completed")).toBeVisible();
  await page.getByLabel("CDME team").selectOption("Additive Manufacturing");
  await expect(
    page.getByText("0 of 0 expected submissions (0%)"),
  ).toBeVisible();
  await expect(page.getByText("0 of 0 goals completed")).toBeVisible();
  await page.getByLabel("CDME team").selectOption("");
  await page.getByLabel("Manager", { exact: true }).selectOption("");
  await page.screenshot({
    path: "reports/prism-management.png",
    fullPage: true,
  });
  await page.getByLabel("View as").selectOption("researcher");
  await expect(page.getByLabel("Student profile")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Export demo data" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: /Cohort progression/i }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Alex Rivera");
  await expect(page.locator("main")).not.toContainText("Jordan Ellis");
  await page.getByLabel("CDME team").selectOption("MELD");
  await expect(
    page.getByRole("heading", { name: "Group too small to report" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.getByRole("button", { name: /Anonymized CSV export/i }).click();
  for (const feature of ["quads", "goals", "evaluations"] as const) {
    await page.getByLabel("Feature", { exact: true }).selectOption(feature);
    await expect(page.locator("main")).not.toContainText("Alex Rivera");
    const rows = researchRows(data.students, year, feature);
    await expect(page.locator("tbody tr")).toHaveCount(rows.length);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const path = await (await download).path();
    expect(await readFile(path!, "utf8")).toBe(researchCsv(rows, feature));
  }
  await page.getByLabel("Feature", { exact: true }).selectOption("goals");
  await page.screenshot({ path: "reports/prism-research.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
