import { PrismaClient } from "@prisma/client";
import { monthDates, monthKey } from "../src/lib/dates";
const db = new PrismaClient();
async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error(
      "Demo seeding is disabled in production. Use admin:create for the real administrator.",
    );
  const admin = await db.user.upsert({
    where: { email: "morgan.hayes@osu.edu" },
    update: {},
    create: {
      name: "Morgan Hayes",
      email: "morgan.hayes@osu.edu",
      role: "ADMIN",
      jobTitle: "Program Administrator",
      jobTitleSource: "MANUAL",
    },
  });
  for (const [name, email, role] of [
    ["Drew Morgan", "drew.morgan@osu.edu", "MANAGEMENT_ADMIN"],
    ["Robin Lee", "robin.lee@osu.edu", "RESEARCHER"],
  ] as const) {
    await db.user.upsert({
      where: { email },
      update: {},
      create: { name, email, role },
    });
  }
  const managers = await Promise.all(
    ["Jordan Ellis", "Taylor Chen"].map((name) =>
      db.user.upsert({
        where: { email: `${name.toLowerCase().replace(" ", ".")}@osu.edu` },
        update: {},
        create: {
          name,
          email: `${name.toLowerCase().replace(" ", ".")}@osu.edu`,
          role: "MANAGER",
          jobTitle: "Engineering Program Manager",
          jobTitleSource: "MANUAL",
        },
      }),
    ),
  );
  const division = await db.division.upsert({
    where: { name: "MELD" },
    update: {},
    create: {
      name: "MELD",
      description:
        "Additive manufacturing, collaborative engineering, and hands-on discovery.",
    },
  });
  const promptData = [
    {
      key: "worked_on",
      label: "What I worked on",
      helpText: "Projects, contributions, and small wins worth remembering.",
      sortOrder: 1,
    },
    {
      key: "need_help",
      label: "What I need help with",
      helpText: "Where could a little guidance make a difference?",
      sortOrder: 2,
    },
    {
      key: "next_month",
      label: "What I’m planning for next month",
      helpText: "The priorities and possibilities on your horizon.",
      sortOrder: 3,
    },
    {
      key: "learned",
      label: "What I learned",
      helpText:
        "A new skill, an unexpected insight, or a lesson to carry forward.",
      sortOrder: 4,
    },
  ];
  const prompts = await Promise.all(
    promptData.map((p) =>
      db.prompt.upsert({ where: { key: p.key }, update: {}, create: p }),
    ),
  );
  const names = [
    "Alex Rivera",
    "Sam Patel",
    "Jamie Brooks",
    "Casey Nguyen",
    "Riley Johnson",
    "Avery Thompson",
    "Cameron Lee",
    "Drew Williams",
  ];
  const projects = [
    "MELD deposition trials",
    "fixture design for the robotic cell",
    "metallographic sample preparation",
    "tensile testing and data analysis",
    "CAD updates for the test assembly",
    "machine calibration and documentation",
    "process parameter experiments",
    "quality checks on printed components",
  ];
  const students = await Promise.all(
    names.map((name, i) =>
      db.user.upsert({
        where: { email: `${name.toLowerCase().replace(" ", ".")}@osu.edu` },
        update: {},
        create: {
          name,
          email: `${name.toLowerCase().replace(" ", ".")}@osu.edu`,
          role: "STUDENT",
          jobTitle: i % 2 ? "Student Research Assistant" : "Student Technician",
          jobTitleSource: "MANUAL",
        },
      }),
    ),
  );
  for (const [i, student] of students.entries()) {
    await db.divisionMember.upsert({
      where: {
        userId_divisionId: { userId: student.id, divisionId: division.id },
      },
      update: {},
      create: { userId: student.id, divisionId: division.id },
    });
    if (
      !(await db.mentorAssignment.findFirst({
        where: { studentId: student.id },
      }))
    )
      await db.mentorAssignment.create({
        data: {
          studentId: student.id,
          managerId: managers[i < 4 ? 0 : 1].id,
          startDate: new Date("2024-01-01T05:00:00Z"),
        },
      });
  }
  const current = monthKey();
  const [year, month] = current.split("-").map(Number);
  for (let offset = 23; offset >= 0; offset--) {
    const key = new Date(Date.UTC(year, month - 1 - offset, 15))
      .toISOString()
      .slice(0, 7);
    const dates = monthDates(key);
    const period = await db.reviewPeriod.upsert({
      where: { month: dates.month },
      update: {},
      create: { ...dates, status: offset ? "CLOSED" : "OPEN" },
    });
    for (let i = 0; i < students.length; i++) {
      if ((offset > 0 && (offset + i) % 2 !== 0) || (!offset && i > 4))
        continue;
      const student = students[i],
        manager = managers[i < 4 ? 0 : 1];
      if (
        await db.reflection.findUnique({
          where: {
            studentId_periodId: { studentId: student.id, periodId: period.id },
          },
        })
      )
        continue;
      const submitted = offset > 0 || i > 0;
      const reviewed = offset > 0 || i === 2;
      const contents = [
        `I supported ${projects[(i + offset) % projects.length]} this month. We completed the initial setup and documented our results for the team.\n\nThe biggest win was catching a measurement inconsistency early and working together to correct it before the next trial.`,
        "I’d like some guidance on choosing the right process parameters and interpreting the results. A short walkthrough with someone experienced would help me approach the next round with more confidence.",
        "Run the next set of experiments, organize the results, and share a short update with the team. I also want to take more ownership of the setup checklist.",
        "I learned that clear documentation saves more time than rushing through a test. Asking questions early helped me understand not just what to do, but why we do it.",
      ];
      const r = await db.reflection.create({
        data: {
          studentId: student.id,
          periodId: period.id,
          status: submitted ? "SUBMITTED" : "DRAFT",
          submittedAt: submitted
            ? new Date(
                +dates.opensAt + Math.min(offset ? 20 : 2, 20) * 86400000,
              )
            : null,
          reviewStatus: reviewed
            ? "REVIEWED"
            : i === 3
              ? "FOLLOW_UP"
              : "NOT_REVIEWED",
          reviewedById: reviewed || i === 3 ? manager.id : null,
          reviewedAt: reviewed ? new Date(+dates.dueAt - 86400000) : null,
          studentTitleSnapshot: student.jobTitle || "",
          answers: {
            create: prompts.map((p, j) => ({
              promptId: p.id,
              promptLabelSnapshot: p.label,
              body: !submitted && j > 1 ? "" : contents[j],
            })),
          },
        },
      });
      if (submitted && (offset + i) % 4 === 0) {
        await db.comment.create({
          data: {
            reflectionId: r.id,
            authorId: manager.id,
            promptId: prompts[1].id,
            body: "Good question. Let’s find 20 minutes this week to walk through the results together. Bring your notes and we’ll work through the next steps.",
          },
        });
        await db.comment.create({
          data: {
            reflectionId: r.id,
            authorId: manager.id,
            body: "Consider pairing this student with the process team for the next trial.",
            visibility: "MANAGER_ONLY",
          },
        });
      }
    }
  }
  await db.notification.upsert({
    where: { dedupeKey: "seed:welcome:alex" },
    update: {},
    create: {
      userId: students[0].id,
      type: "PERIOD_OPENED",
      title: "A new month, a fresh perspective",
      body: "Your monthly reflection is ready. Take a moment to capture what’s moving you forward.",
      dedupeKey: "seed:welcome:alex",
    },
  });
  console.log(
    `Seed ready: ${students.length} students, ${managers.length} managers, ${admin.name}, 24 review periods.`,
  );
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
