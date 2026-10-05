import { chromium } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { performance } from "node:perf_hooks";
import { mkdirSync, writeFileSync } from "node:fs";
const label = process.argv[2] || "baseline";
const base = "http://localhost:3000";
const db = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
const queries = [];
db.$on("query", (e) => queries.push({ ms: e.duration, sql: e.query }));
const id = `profile-${Date.now()}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(90000);
const issues = [];
page.on("pageerror", (e) => issues.push(e.message));
page.on("console", (m) => {
  if (m.type() === "warning" || m.type() === "error") issues.push(m.text());
});
const cdp = await page.context().newCDPSession(page);
await cdp.send("Audits.enable");
cdp.on("Audits.issueAdded", (e) => issues.push(JSON.stringify(e.issue)));
const time = async (fn) => {
  const start = performance.now();
  await fn();
  const elapsed = Math.round(performance.now() - start); console.log(`Measured ${elapsed} ms`); return elapsed;
};
const median = (a) => [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)];
const result = {
  label,
  mode: "Next development / local SQLite / unthrottled Chromium",
  sampleCount: 5,
};
try {
  await db.user.create({
    data: {
      id,
      name: "Performance Fixture",
      email: `${id}@example.edu`,
      role: "STUDENT",
    },
  });
  await db.quadChartSubmission.createMany({
    data: Array.from({ length: 120 }, (_, i) => ({
      studentId: id,
      month: `${2005 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
      workedOn: "Measured fixture performance. ".repeat(70),
      needHelpWith: "Inspection review. ".repeat(70),
      planningNext: "Validate revised parts. ".repeat(70),
      learned: "Document repeatability. ".repeat(70),
      status: "SUBMITTED",
      submittedAt: new Date("2020-01-01"),
    })),
  });
  result.loginColdMs = await time(() => page.goto(`${base}/login`));
  const login = await page.request.post(`${base}/api/auth`, {
    form: { userId: id },
    headers: { Origin: base }, timeout: 120000,
    maxRedirects: 0,
    timeout: 120000,
  });
  if (login.status() !== 303) throw new Error("Profile login failed");
  result.studentColdMs = await time(async () => {
    await page.goto(`${base}/student`);
    await page.getByRole("button", { name: "Submit quad chart" }).isVisible();
    await page.waitForFunction(
      () => document.querySelector("fieldset")?.disabled === false,
    );
  });
  result.historyColdMs = await time(async () => {
    await page.goto(`${base}/student/history`);
    await page.getByRole("heading", { name: "Submission history" }).waitFor();
  });
  const student = [],
    history = [],
    transitions = [];
  for (let i = 0; i < 5; i++) {
    student.push(
      await time(async () => {
        await page.goto(`${base}/student`);
        await page.waitForFunction(
          () => document.querySelector("fieldset")?.disabled === false,
        );
      }),
    );
    transitions.push(
      await time(async () => {
        await page.getByRole("link", { name: "History", exact: true }).click();
        await page
          .getByRole("heading", { name: "Submission history" })
          .waitFor();
      }),
    );
    history.push(await time(() => page.goto(`${base}/student/history`)));
  }
  result.studentWarmMs = { median: median(student), samples: student };
  result.historyWarmMs = { median: median(history), samples: history };
  result.historyTransitionMs = {
    median: median(transitions),
    samples: transitions,
  };
  result.historyHtmlBytes = Buffer.byteLength(
    await (await page.request.get(`${base}/student/history`)).text(),
  );
  result.historyRows = await page.locator("tbody tr, .history-item").count();
  await page.goto(`${base}/student`);
  await page.waitForFunction(
    () => document.querySelector("fieldset")?.disabled === false,
  );
  result.resources = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("/_next/"))
      .map((r) => ({
        url: r.name.split("/").at(-1),
        bytes: r.encodedBodySize,
        type: r.initiatorType,
      })),
  );
  // Warm the API compile separately; then record network time and debounce delay.
  const payload = {
    month: "2001-02",
    workedOn: "",
    needHelpWith: "",
    planningNext: "",
    learned: "",
    intent: "draft",
  };
  result.apiColdMs = await time(() =>
    page.request.post(`${base}/api/submissions`, {
      data: payload,
      headers: { Origin: base }, timeout: 120000,
      timeout: 120000,
    }),
  );
  const api = [];
  for (let i = 0; i < 5; i++)
    api.push(
      await time(() =>
        page.request.post(`${base}/api/submissions`, {
          data: payload,
          headers: { Origin: base }, timeout: 120000,
        }),
      ),
    );
  result.apiWarmMs = { median: median(api), samples: api };
  let saves = 0;
  const starts = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/submissions") && r.method() === "POST") {
      saves++;
      starts.push(performance.now());
    }
  });
  const box = page.getByRole("textbox").first();
  await box.pressSequentially("Thirty characters of reflection.", {
    delay: 30,
  });
  const typedAt = performance.now();
  await page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/submissions") && r.request().method() === "POST",
  );
  await page.waitForTimeout(1200);
  result.typingBurstRequests = saves;
  result.debounceMs = Math.round(starts[0] - typedAt);
  queries.length = 0;
  result.rawHistoryDbMs = await time(() =>
    db.quadChartSubmission.findMany({
      where: { studentId: id },
      orderBy: { month: "desc" },
    }),
  );
  result.rawHistoryQueryCount = queries.length;
  result.lookupPlan = await db.$queryRawUnsafe(
    "EXPLAIN QUERY PLAN SELECT * FROM QuadChartSubmission WHERE studentId = ? AND month = ?",
    id,
    "2001-02",
  );
  result.issues = [...new Set(issues)];
} finally {
  await browser.close();
  await db.quadChartSubmission.deleteMany({ where: { studentId: id } });
  await db.user.delete({ where: { id } }).catch(() => {});
  await db.$disconnect();
}
mkdirSync("reports", { recursive: true });
writeFileSync(
  `reports/${label}.json`,
  JSON.stringify(result, (_, v) => (typeof v === "bigint" ? Number(v) : v), 2),
);
console.log(
  JSON.stringify(result, (_, v) => (typeof v === "bigint" ? Number(v) : v), 2),
);
