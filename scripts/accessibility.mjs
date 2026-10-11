import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";
const base = resolve(tmpdir(), "cdme-browser");
await mkdir(base, { recursive: true });
const profile = await mkdtemp(resolve(base, "lighthouse-"));
if (!profile.startsWith(base + sep))
  throw new Error("Unsafe temporary profile path");
const context = await chromium.launchPersistentContext(profile, {
  headless: true,
  args: ["--remote-debugging-port=9222"],
  viewport: { width: 1440, height: 1000 },
});
try {
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(120000);
  page.setDefaultTimeout(60000);
  await page.goto("http://localhost:3000/sign-in");
  const value = await page
    .locator("option")
    .filter({ hasText: "Alex Rivera" })
    .getAttribute("value");
  await page.getByLabel("Preview a workspace").selectOption(value);
  await page
    .getByRole("button", { name: "Continue with demo profile" })
    .click();
  await page.waitForURL("**/dashboard");
  await page.goto("http://localhost:3000/reflections");
  await page.locator(".quad-card").first().waitFor();
  const result = await lighthouse("http://localhost:3000/reflections", {
    port: 9222,
    onlyCategories: ["accessibility"],
    output: ["json", "html"],
    formFactor: "desktop",
    screenEmulation: { disabled: true },
    disableStorageReset: true,
    logLevel: "error",
  });
  if (
    !result ||
    new URL(result.lhr.finalDisplayedUrl).pathname !== "/reflections"
  )
    throw new Error(
      "The audit did not reach the authenticated reflection editor.",
    );
  await mkdir("reports", { recursive: true });
  await writeFile("reports/lighthouse-accessibility.json", result.report[0]);
  await writeFile("reports/lighthouse-accessibility.html", result.report[1]);
  console.log(
    "Lighthouse accessibility:",
    result.lhr.categories.accessibility.score * 100,
  );
  if (result.lhr.categories.accessibility.score < 0.9) process.exitCode = 1;
} finally {
  await context.close();
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 20,
    retryDelay: 250,
  });
}
