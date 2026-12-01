import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createDemoData, currentPeriod } from "../../src/components/demo/data";
import { academicYear, yearLabel } from "../../src/lib/academic-year";

test("meeting demo completes all three workflows and persists across reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome back, Alex." }),
  ).toBeVisible();
  await page.screenshot({ path: "reports/prism-overview.png", fullPage: true });
  const navigation = page.getByRole("navigation", { name: "Demo navigation" });
  await navigation.getByRole("button", { name: "Quad charts" }).click();
  await page
    .getByLabel("Accomplishments", { exact: true })
    .fill("Validated five fixtures with dimensional deviation below 0.2 mm.");
  // Optional Quad Chart image attachments: upload multiple, preview, remove one, keep one
  const pngBuffer = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  await page.getByLabel("Attach images").setInputFiles([
    { name: "fixture-a.png", mimeType: "image/png", buffer: pngBuffer },
    { name: "fixture-b.png", mimeType: "image/png", buffer: pngBuffer },
  ]);
  await expect(page.getByAltText("fixture-a.png")).toBeVisible();
  await expect(page.getByAltText("fixture-b.png")).toBeVisible();
  await page.getByRole("button", { name: "Remove fixture-a.png" }).click();
  await expect(page.getByAltText("fixture-a.png")).toHaveCount(0);
  await expect(page.getByAltText("fixture-b.png")).toBeVisible();
  await page.getByRole("button", { name: "Submit quad chart" }).click();
  await expect(page.getByRole("status")).toContainText("Quad chart submitted");
  await page.reload();
  await navigation.getByRole("button", { name: "Quad charts" }).click();
  await expect(page.getByLabel("Accomplishments", { exact: true })).toHaveValue(
    /Validated five fixtures/,
  );
  await expect(page.getByAltText("fixture-b.png")).toBeVisible();
  await expect(
    page.getByLabel("Accomplishments", { exact: true }),
  ).toHaveAttribute("readonly", "");
  await page.getByLabel("View as").selectOption("staff");
  await expect(page.getByAltText("fixture-b.png")).toBeVisible();
  // Manager account scoping: Marcus Webb sees only his students (Devon & Elena), not Alex
  await page.getByLabel("Manager account").selectOption("Marcus Webb");
  await expect(page.getByLabel("Student profile")).not.toContainText("Alex Rivera");
  await page.getByLabel("Manager account").selectOption("Taylor Chen");
  await expect(
    page.getByRole("heading", { name: "No students assigned yet." }),
  ).toBeVisible();
  await page.getByLabel("Manager account").selectOption("Jordan Ellis");
  await page.getByLabel("Student profile").selectOption("alex");
  await page
    .getByLabel("Feedback for Alex")
    .fill("Good evidence. Bring the measurement summary to our check-in.");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByRole("status")).toContainText("marked reviewed");
  await page.screenshot({ path: "reports/prism-quad.png", fullPage: true });
  await page.getByLabel("View as").selectOption("student");
  await expect(
    page.getByText(
      "Good evidence. Bring the measurement summary to our check-in.",
      { exact: true },
    ),
  ).toBeVisible();

  await navigation.getByRole("button", { name: "Goal setting" }).click();
  await page.getByRole("button", { name: "New SMART goal" }).click();
  await page.getByLabel("Specific goal").fill("Document the validated process");
  await page
    .getByLabel("Measurable outcome")
    .fill("Publish one process guide reviewed by Jordan.");
  await page
    .getByLabel("Attainable plan")
    .fill("Use the five completed build records and one mentor review.");
  await page
    .getByLabel("Relevance", { exact: true })
    .fill("Help other students repeat successful builds.");
  await page.getByLabel("Target date").fill("2026-12-18");
  await page.getByRole("button", { name: "Save goal", exact: true }).click();
  let goal = page.getByRole("article").filter({
    has: page.getByRole("heading", {
      name: "Document the validated process",
      exact: true,
    }),
  });
  await goal.getByRole("slider").fill("100");
  await goal
    .getByLabel("New progress note")
    .fill("Guide reviewed and published to the team.");
  await goal.getByRole("button", { name: "Save progress note" }).click();
  await expect(goal.getByText("Completed", { exact: true })).toBeVisible();
  await page.reload();
  await navigation.getByRole("button", { name: "Goal setting" }).click();
  goal = page.getByRole("article").filter({
    has: page.getByRole("heading", {
      name: "Document the validated process",
      exact: true,
    }),
  });
  await expect(goal.getByRole("slider")).toHaveValue("100");
  await expect(
    goal.getByText("Guide reviewed and published to the team.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({ path: "reports/prism-goals.png", fullPage: true });

  const curYear = academicYear();
  const curLabel = yearLabel(curYear);
  const prevLabel = yearLabel(curYear - 1);

  await navigation
    .getByRole("button", { name: "Performance evaluations" })
    .click();
  // State A: No evaluation started for current school year
  await expect(
    page.getByRole("heading", { name: `No evaluation started for ${curLabel}` }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: `Start ${curLabel} Evaluation` })
    .click();

  const submitSelfAssessment = page.getByRole("button", {
    name: "Submit self-assessment",
  });
  await expect(submitSelfAssessment).toBeDisabled();
  // Verify zero duplicate rating dropdowns in the evaluation form
  await expect(page.locator(".prism-criteria-list select")).toHaveCount(0);
  // Verify interactive info tooltip popover works on competency
  await page
    .getByRole("button", { name: "About Engineering Habits of Mind" })
    .click();
  await expect(page.getByRole("tooltip")).toContainText("systems thinking");

  const seven = [
    ["Communication", "4 - Master"],
    ["Engineering Habits of Mind", "3 - Proficient"],
    ["Financial Competency", "2 - Developing"],
    ["Leadership", "3 - Proficient"],
    ["Teamwork", "4 - Master"],
    ["Multi-Disciplinary Problem-Solving", "3 - Proficient"],
  ] as const;
  for (const [criterion, choice] of seven) {
    await page
      .getByRole("radiogroup", { name: criterion, exact: true })
      .getByRole("radio", { name: choice, exact: true })
      .click();
  }
  await expect(submitSelfAssessment).toBeDisabled();
  await page
    .getByRole("radiogroup", { name: "Project Management", exact: true })
    .getByRole("radio", { name: "3 - Proficient", exact: true })
    .click();
  await page.reload();
  await navigation
    .getByRole("button", { name: "Performance evaluations" })
    .click();
  await expect(
    page
      .getByRole("radiogroup", { name: "Communication", exact: true })
      .getByRole("radio", { name: "4 - Master", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByLabel("View as").selectOption("staff");
  await expect(
    page.getByRole("button", { name: "Publish evaluation" }),
  ).toBeDisabled();
  await page.getByLabel("View as").selectOption("student");
  await submitSelfAssessment.click();
  await expect(page.getByRole("status")).toContainText(
    "Self-assessment submitted",
  );
  // Submitted self-eval locks student from editing again in the same school year
  await expect(submitSelfAssessment).toHaveCount(0);

  await page.getByLabel("View as").selectOption("staff");
  await page
    .getByRole("radiogroup", { name: "Communication", exact: true })
    .getByRole("radio", { name: "3 - Proficient", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Strengths", exact: true })
    .fill("Clear measurement records and a repeatable process.");
  await page
    .getByLabel("Areas for improvement", { exact: true })
    .fill("Raise inspection scheduling risks earlier.");
  await page
    .getByLabel("Recommended next steps", { exact: true })
    .fill("Lead the next validation review with a new student.");
  await page.getByLabel("View as").selectOption("student");
  await expect(
    page.getByText("Clear measurement records and a repeatable process.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Publish evaluation" }),
  ).toHaveCount(0);
  await page.getByLabel("View as").selectOption("staff");
  await expect(
    page.getByRole("textbox", { name: "Strengths", exact: true }),
  ).toHaveValue("Clear measurement records and a repeatable process.");
  await page.getByRole("button", { name: "Publish evaluation" }).click();
  await expect(page.getByRole("status")).toContainText("Evaluation published");
  // Once published, manager form is replaced by read-only summary + Outlook invite
  await expect(
    page.getByRole("button", { name: "Publish evaluation" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Generate Outlook Meeting Invite" })
    .click();
  await expect(page.getByRole("status")).toContainText("Outlook 1-on-1 invite");

  await page.getByLabel("View as").selectOption("student");
  await expect(
    page.getByText(
      `This ${curLabel} evaluation is finalized and read-only.`,
      { exact: false },
    ),
  ).toBeVisible();
  await expect(submitSelfAssessment).toHaveCount(0);
  await expect(
    page.getByRole("row", {
      name: /Communication.*4 - Master.*3 - Proficient/,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Clear measurement records and a repeatable process.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByText("Project and goal context at publication").click();
  await expect(
    page.getByText("Document the validated process — 100% complete"),
  ).toBeVisible();
  await page.screenshot({
    path: "reports/prism-evaluation.png",
    fullPage: true,
  });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export demo data" }).click();
  expect((await downloadPromise).suggestedFilename()).toBe(
    "cdme-prism-demo.json",
  );
  await page.reload();
  await navigation
    .getByRole("button", { name: "Performance evaluations" })
    .click();
  await expect(
    page.getByText("Clear measurement records and a repeatable process.", {
      exact: true,
    }),
  ).toBeVisible();
  // Historical school year without evaluation shows read-only empty state
  await page.getByLabel("Academic year").selectOption(String(curYear - 1));
  await expect(
    page.getByRole("heading", { name: `No evaluation recorded for ${prevLabel}` }),
  ).toBeVisible();
  await page.getByLabel("Academic year").selectOption(String(curYear));

  // Maya has a historical evaluation from the previous school year
  await page.getByLabel("Student profile").selectOption("maya");
  await page.getByRole("button", { name: `View ${prevLabel}` }).click();
  await expect(
    page.getByText(`This ${prevLabel} evaluation is finalized and read-only.`, {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByLabel("Academic year").selectOption(String(curYear));

  await page.getByLabel("Student profile").selectOption("sam");
  await expect(
    page.getByRole("heading", { name: `No evaluation started for ${curLabel}` }),
  ).toBeVisible();
  await expect(
    page.getByText("Clear measurement records and a repeatable process.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByLabel("Student profile").selectOption("alex");
  await expect(
    page.getByText("Clear measurement records and a repeatable process.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await page.getByRole("button", { name: "Restore sample data" }).click();
  await navigation
    .getByRole("button", { name: "Performance evaluations" })
    .click();
  await expect(
    page.getByRole("heading", { name: `No evaluation started for ${curLabel}` }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("all demo screens are accessible and fit a phone", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("View as").selectOption("staff");
  for (const name of [
    "Overview",
    "Quad charts",
    "Goal setting",
    "Performance evaluations",
  ]) {
    await page
      .getByRole("navigation", { name: "Demo navigation" })
      .getByRole("button", { name, exact: true })
      .click();
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(scan.violations, name).toEqual([]);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      name,
    ).toBe(true);
    await page.screenshot({
      path: `reports/prism-mobile-${name.split(" ")[0].toLowerCase()}.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1050 });
  }
  await page.getByLabel("View as").selectOption("student");
  await page.setViewportSize({ width: 390, height: 844 });
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(scan.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("older saved reviews load without student scores", async ({ page }) => {
  const data = createDemoData();
  const legacyData = {
    ...data,
    students: data.students.map(({ selfAssessments, ...student }) => {
      void selfAssessments;
      return {
        ...student,
        evaluations: [
          {
            id: "legacy-review",
            period: currentPeriod(),
            publishedAt: "2026-11-01T12:00:00.000Z",
            reviewer: student.mentor,
            ratings: [4, 3, 3, 4],
            strengths: "Existing review feedback",
            improvement: "Practice presentations",
            nextSteps: "Lead a review",
            accomplishments: "Completed a build",
            goals: [],
          },
        ],
      };
    }),
  };
  await page.addInitScript(
    (stored) =>
      localStorage.setItem("cdme-prism-demo-v1", JSON.stringify(stored)),
    legacyData,
  );
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Demo navigation" })
    .getByRole("button", { name: "Performance evaluations" })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await expect(
    page.getByText("Existing review feedback", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Not recorded", exact: true }),
  ).toHaveCount(4);
  await expect(
    page
      .getByRole("radiogroup", { name: "Communication", exact: true })
      .getByRole("radio", { checked: true }),
  ).toHaveCount(0);
});

test("invalid stored data offers recovery instead of crashing", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("cdme-prism-demo-v1", "{broken"),
  );
  await page.goto("/demo");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Saved demo data could not be loaded",
  );
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await page.getByRole("button", { name: "Restore sample data" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("blocked browser storage does not falsely report a successful save", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage blocked", "QuotaExceededError");
    };
  });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Demo navigation" })
    .getByRole("button", { name: "Quad charts" })
    .click();
  await page.getByLabel("Project title").fill("An in-memory draft");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Changes are only in memory",
  );
  await expect(
    page.getByText("Not saved to browser", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Project title")).toHaveValue(
    "An in-memory draft",
  );
});
