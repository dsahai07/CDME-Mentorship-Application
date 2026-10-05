import { PrismaClient } from "@prisma/client";
import { monthsBack } from "../src/lib/months";
const db = new PrismaClient();
async function main() {
  const users = [
    {
      id: "admin",
      name: "Morgan Hayes",
      role: "ADMIN" as const,
      jobTitle: "Program Administrator",
    },
    {
      id: "manager-1",
      name: "Jordan Ellis",
      role: "MANAGER" as const,
      jobTitle: "Manufacturing Engineering Manager",
    },
    {
      id: "manager-2",
      name: "Taylor Chen",
      role: "MANAGER" as const,
      jobTitle: "Research Program Manager",
    },
    ...[
      "Alex Rivera",
      "Sam Patel",
      "Jamie Brooks",
      "Casey Nguyen",
      "Riley Johnson",
    ].map((name, i) => ({
      id: `student-${i + 1}`,
      name,
      role: "STUDENT" as const,
      jobTitle: "CDME Student Research Assistant 1",
      managerId: i < 3 ? "manager-1" : "manager-2",
    })),
  ];
  for (const user of users)
    await db.user.upsert({
      where: { id: user.id },
      update: {},
      create: {
        ...user,
        email: `${user.name.toLowerCase().replace(" ", ".")}@example.edu`,
      },
    });
  const months = monthsBack(6);
  for (let i = 1; i <= 5; i++)
    for (let j = 0; j < months.length; j++) {
      if (j === 0 && i > 3) continue;
      const status =
        j === 0
          ? i === 1
            ? "DRAFT"
            : i === 2
              ? "SUBMITTED"
              : "REVIEWED"
          : "REVIEWED";
      const submission = await db.quadChartSubmission.upsert({
        where: {
          studentId_month: { studentId: `student-${i}`, month: months[j] },
        },
        update: {},
        create: {
          studentId: `student-${i}`,
          month: months[j],
          status,
          workedOn: `Built and inspected fixture revision ${6 - j}. Documented measurements and supported the team's additive manufacturing trials.`,
          needHelpWith:
            "I would appreciate a review of my tolerance stack-up and guidance on selecting the right inspection method.",
          planningNext:
            "Validate the revised fixture, compare test results, and share a short process guide with the team.",
          learned:
            "Small changes in setup can affect repeatability. Keeping detailed test notes made troubleshooting much easier.",
          submittedAt:
            status === "DRAFT" ? null : new Date(`${months[j]}-20T16:00:00Z`),
        },
      });
      if (j > 0)
        await db.managerComment.upsert({
          where: { id: `sample-${i}-${months[j]}` },
          update: {},
          create: {
            id: `sample-${i}-${months[j]}`,
            submissionId: submission.id,
            managerId: i <= 3 ? "manager-1" : "manager-2",
            body: "Good progress on documentation. Let’s review the inspection plan together at our next check-in.",
          },
        });
    }
  console.log(
    "Seeded 1 admin, 2 managers, 5 students, and six months of charts.",
  );
}
main().finally(() => db.$disconnect());
