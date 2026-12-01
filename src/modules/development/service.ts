import type { Prisma } from "@prisma/client";
import type { Actor } from "@/lib/policy";
import { AppError, Conflict, Forbidden, NotFound } from "@/lib/errors";
import { blankQuad, type Student, type Goal } from "@/components/demo/data";
import { parseSchoolYear, schoolYearKey, yearLabel } from "@/lib/academic-year";
import { validatePhotoDataUrl } from "@/lib/photos";
import {
  buildResearchAnalytics,
  researchRows,
  researchCsv,
} from "@/lib/prism-reporting";
import { activeWhere } from "@/modules/reflections/repo";
import { developmentRepo, developmentTransaction } from "./repo";
import {
  developmentSchema,
  emptyDevelopment,
  researchDashboardQuery,
  researchQuery,
  type Development,
} from "./schema";

type Repo = ReturnType<typeof developmentRepo>;
async function actorFromDatabase(actor: Actor, repo: Repo) {
  const user = await repo.actor(actor.id);
  if (!user?.isActive) throw new Forbidden();
  return user;
}
function scope(actor: Actor): Prisma.UserWhereInput {
  if (actor.role === "STUDENT") return { id: actor.id };
  if (actor.role === "MANAGER")
    return { mentors: { some: { managerId: actor.id, ...activeWhere() } } };
  if (["ADMIN", "MANAGEMENT_ADMIN"].includes(actor.role)) return {};
  throw new Forbidden();
}
function toStudent(
  row: Awaited<ReturnType<Repo["students"]>>[number],
  actorRole: string,
): Student {
  const data = row.development
    ? developmentSchema.parse(row.development.data)
    : emptyDevelopment();
  const quads: Student["quads"] = {};
  for (const r of row.reflections) {
    const answers = Array.isArray(r.originalSubmission)
      ? (r.originalSubmission as { key: string; label: string; body: string }[])
      : r.answers.map((a) => ({
        key: a.prompt.key,
        label: a.promptLabelSnapshot,
        body: a.body,
      }));
    const find = (key: string) =>
      answers.find((a) => a.key === key)?.body ?? "";
    const reviews: NonNullable<Student["quads"][string]["reviews"]> =
      r.reviewEvents.map((e) => ({
        reviewer: e.reviewerName,
        role: e.reviewerRole === "ADMIN" ? "Admin" : "Manager",
        status: e.status === "REVIEWED" ? "Approved" : "Follow-up",
        at: e.createdAt.toISOString(),
        comment: "",
      }));
    // The legacy review has an explicit reviewer and date. Status alone is insufficient.
    if (
      !reviews.length &&
      r.reviewer &&
      r.reviewedAt &&
      r.reviewStatus !== "NOT_REVIEWED" &&
      ["ADMIN", "MANAGER"].includes(r.reviewer.role)
    )
      reviews.push({
        reviewer: r.reviewer.name,
        role: r.reviewer.role === "ADMIN" ? "Admin" : "Manager",
        status: r.reviewStatus === "REVIEWED" ? "Approved" : "Follow-up",
        at: r.reviewedAt.toISOString(),
        comment: "",
      });
    quads[r.period.month.toISOString().slice(0, 7)] = {
      ...blankQuad(),
      project: r.period.label,
      objectives: find("objectives"),
      accomplishments: find("worked_on"),
      challenges: find("need_help"),
      nextSteps: find("next_month"),
      learned: find("learned"),
      historicalAnswers: answers,
      status: r.status === "DRAFT" ? "Draft" : "Submitted",
      submittedAt: r.submittedAt?.toISOString(),
      reviews,
      comments: r.comments.map((c) => ({
        reviewer: `${c.author.name} (${c.author.role === "STUDENT" ? "Student" : c.author.role === "ADMIN" ? "Admin" : "Manager"})`,
        at: c.createdAt.toISOString(),
        text: c.body,
      })),
      photos:
        "attachments" in r && Array.isArray(r.attachments)
          ? r.attachments.map((a) => ({
              id: a.id,
              name: a.name,
              data: a.data,
            }))
          : undefined,
    };
  }
  return {
    id: row.id,
    name: row.name,
    title: row.jobTitle ?? "",
    division: row.divisions.map((d) => d.division.name).join(" · "),
    mentor: row.mentors.map((m) => m.manager.name).join(" · "),
    quads,
    ...data,
    evaluationDrafts: actorRole === "STUDENT" ? {} : data.evaluationDrafts,
  };
}
function expectedMonthsByStudent(
  rows: Awaited<ReturnType<Repo["students"]>>,
  periods: Awaited<ReturnType<Repo["periods"]>>,
) {
  return Object.fromEntries(
    rows.map((row) => [
      row.id,
      periods
        .filter(
          (p) =>
            p.month <= new Date() &&
            p.dueAt.getTime() >=
              Math.min(
                row.createdAt.getTime(),
                ...row.reflections.map((r) => r.period.month.getTime()),
              ),
        )
        .map((p) => p.month.toISOString().slice(0, 7)),
    ]),
  );
}
export async function workspace(actorInput: Actor, studentId?: string) {
  const repo = developmentRepo();
  const actor = await actorFromDatabase(actorInput, repo);
  const rows = await repo.students(
    { AND: [scope(actor), ...(studentId ? [{ id: studentId }] : [])] },
    ["MANAGER", "ADMIN"].includes(actor.role),
  );
  if (studentId && !rows.length) throw new NotFound();
  const periods = await repo.periods();
  return {
    students: rows.map((row) => toStudent(row, actor.role)),
    versions: Object.fromEntries(
      rows.map((row) => [row.id, row.development?.version ?? 0]),
    ),
    expected: expectedMonthsByStudent(rows, periods),
  };
}
export async function historicalRecord(
  actor: Actor,
  studentId: string,
  feature: string,
  id: string,
) {
  const { students } = await workspace(actor, studentId);
  const student = students[0];
  const exists =
    feature === "quads"
      ? student.quads[id]
      : feature === "goals"
        ? student.goals.find((g) => g.id === id)
        : feature === "evaluations"
          ? student.evaluations.find((e) => e.id === id)
          : false;
  if (!exists) throw new NotFound();
  return student;
}
export async function research(actorInput: Actor, input: unknown) {
  const repo = developmentRepo();
  const actor = await actorFromDatabase(actorInput, repo);
  if (actor.role !== "RESEARCHER") throw new Forbidden();
  const query = researchQuery.parse(input);
  const rows = await repo.students({}, false, false);
  // Raw records never cross the service boundary for this role.
  const anonymous = researchRows(
    rows.map((row) => toStudent(row, actor.role)),
    query.year,
    query.feature,
  );
  return {
    ...query,
    rows: anonymous,
    csv: researchCsv(anonymous, query.feature),
  };
}
export async function researchDashboard(actorInput: Actor, input: unknown) {
  const repo = developmentRepo();
  const actor = await actorFromDatabase(actorInput, repo);
  if (actor.role !== "RESEARCHER") throw new Forbidden();
  const query = researchDashboardQuery.parse(input);
  const [rows, periods] = await Promise.all([
    repo.students({}, false, false),
    repo.periods(),
  ]);
  const students = rows.map((row) => toStudent(row, actor.role));
  const expected = expectedMonthsByStudent(rows, periods);
  return buildResearchAnalytics(students, query.year, expected, query.team);
}
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const originalGoal = (g: Goal) => ({
  title: g.title,
  measure: g.measure,
  attainable: g.attainable,
  relevant: g.relevant,
  due: g.due,
  academicYear: g.academicYear,
  milestones: g.milestones,
});
function assertUnchanged(a: unknown, b: unknown) {
  if (!same(a, b))
    throw new Forbidden(
      "Original submissions and existing review records cannot be overwritten.",
    );
}
function validatePhoto(data: string) {
  validatePhotoDataUrl(data);
}
export async function saveDevelopment(
  actorInput: Actor,
  studentId: string,
  version: number,
  input: unknown,
) {
  if (!Number.isInteger(version) || version < 0)
    throw new AppError("Invalid version.");
  if (Buffer.byteLength(JSON.stringify(input)) > 10_000_000)
    throw new AppError(
      "This student workspace exceeds the 10 MB storage limit. Contact your administrator.",
    );
  const next = developmentSchema.parse(input);
  return developmentTransaction(async (repo) => {
    await repo.lock(studentId);
    const actor = await actorFromDatabase(actorInput, repo);
    if (!["STUDENT", "MANAGER", "ADMIN"].includes(actor.role))
      throw new Forbidden();
    const rows = await repo.students(
      { AND: [scope(actor), { id: studentId }] },
      actor.role !== "STUDENT",
    );
    if (!rows.length) throw new NotFound();
    const stored = await repo.get(studentId);
    const previous = stored
      ? developmentSchema.parse(stored.data)
      : emptyDevelopment();
    if ((stored?.version ?? 0) !== version)
      throw new Conflict(
        "This record changed in another session. Reload before saving; copy unsaved text first.",
      );
    const now = new Date().toISOString();
    if (new Set(next.goals.map((g) => g.id)).size !== next.goals.length)
      throw new AppError("Duplicate goal.");
    for (const old of previous.goals)
      if (!next.goals.some((g) => g.id === old.id))
        throw new Forbidden("Existing goals must be preserved.");
    next.goals = next.goals.map((goal) => {
      const old = previous.goals.find((g) => g.id === goal.id);
      if (!old) {
        if (
          actor.role !== "STUDENT" ||
          !goal.academicYear ||
          [goal.title, goal.measure, goal.attainable, goal.relevant].some(
            (v) => !v.trim(),
          )
        )
          throw new AppError(
            "Create a complete SMART goal with an academic year as the student.",
          );
        if (goal.reviews?.length) throw new Forbidden();
        const notes = goal.progressNotes ?? [];
        if (new Set(notes.map((n) => n.id)).size !== notes.length)
          throw new AppError("Duplicate note.");
        for (const note of notes) {
          if (!note.text.trim() && !note.photos.length)
            throw new AppError("Add a note or photo.");
          note.at = now;
          note.photos.forEach((p) => validatePhoto(p.data));
        }
        return {
          ...goal,
          original: originalGoal(goal),
          reviews: [],
          progressNotes: notes,
        };
      }
      if (actor.role === "STUDENT") {
        assertUnchanged(goal.reviews ?? [], old.reviews ?? []);
        // The year is independent of the deadline and fixed once assigned.
        if (old.academicYear != null)
          assertUnchanged(goal.academicYear, old.academicYear);
        assertUnchanged(goal.notes, old.notes);
        const notes = goal.progressNotes ?? [],
          oldNotes = old.progressNotes ?? [];
        assertUnchanged(notes.slice(0, oldNotes.length), oldNotes);
        if (
          notes.length < oldNotes.length ||
          notes.length > oldNotes.length + 1
        )
          throw new Forbidden();
        if (notes.length > oldNotes.length) {
          const note = notes[notes.length - 1];
          if (!note.text.trim() && !note.photos.length)
            throw new AppError("Add a note or photo.");
          if (oldNotes.some((n) => n.id === note.id))
            throw new AppError("Duplicate note.");
          note.at = now;
          note.photos.forEach((p) => validatePhoto(p.data));
        }
      } else {
        assertUnchanged(
          { ...goal, reviews: undefined },
          { ...old, reviews: undefined },
        );
        const reviews = goal.reviews ?? [],
          oldReviews = old.reviews ?? [];
        assertUnchanged(reviews.slice(0, oldReviews.length), oldReviews);
        if (
          reviews.length < oldReviews.length ||
          reviews.length > oldReviews.length + 1
        )
          throw new Forbidden();
        if (reviews.length > oldReviews.length)
          reviews[reviews.length - 1] = {
            ...reviews[reviews.length - 1],
            reviewer: actor.name,
            role: actor.role === "ADMIN" ? "Admin" : "Manager",
            at: now,
          };
      }
      return { ...goal, original: old.original ?? originalGoal(old) };
    });
    if (actor.role === "STUDENT") {
      assertUnchanged(next.evaluations, previous.evaluations);
      // Manager drafts are never sent to students; retain them on the server.
      if (Object.keys(next.evaluationDrafts).length) throw new Forbidden();
      next.evaluationDrafts = previous.evaluationDrafts;
      const seenYears = new Set<number>();
      for (const [period, assessment] of Object.entries(next.selfAssessments)) {
        const yr = parseSchoolYear(period);
        if (seenYears.has(yr))
          throw new AppError(
            `Only one self-evaluation is allowed per school year (${yearLabel(yr)}).`,
          );
        seenYears.add(yr);
        const old = previous.selfAssessments[period];
        if (!same(assessment, old)) {
          if (
            previous.evaluations.some(
              (e) =>
                (e.academicYear ?? parseSchoolYear(e.schoolYear ?? e.period)) ===
                yr,
            )
          )
            throw new AppError(
              `An evaluation has already been completed for ${yearLabel(yr)}.`,
            );
          if (old?.submittedAt)
            throw new Forbidden(
              "Your self-assessment for this school year has already been submitted.",
            );
          assessment.schoolYear = schoolYearKey(yr);
          if (assessment.submittedAt) assessment.submittedAt = now;
        }
      }
      for (const period of Object.keys(previous.selfAssessments))
        if (!next.selfAssessments[period]) throw new Forbidden();
    } else {
      assertUnchanged(next.selfAssessments, previous.selfAssessments);
      for (const e of previous.evaluations) {
        const current = next.evaluations.find((n) => n.id === e.id);
        assertUnchanged(
          current
            ? { ...current, outlookMeeting: undefined, calibration: undefined }
            : undefined,
          { ...e, outlookMeeting: undefined, calibration: undefined },
        );
      }
      const added = next.evaluations.filter(
        (e) => !previous.evaluations.some((p) => p.id === e.id),
      );
      if (
        new Set(next.evaluations.map((e) => e.id)).size !==
        next.evaluations.length ||
        added.length > 1
      )
        throw new Forbidden();
      for (const e of added) {
        const yr = e.academicYear ?? parseSchoolYear(e.schoolYear ?? e.period);
        if (
          previous.evaluations.some(
            (p) =>
              (p.academicYear ?? parseSchoolYear(p.schoolYear ?? p.period)) ===
              yr,
          )
        )
          throw new AppError(
            `Only one performance evaluation is allowed per school year (${yearLabel(yr)}).`,
          );
        const assessment =
          previous.selfAssessments[e.schoolYear ?? schoolYearKey(yr)] ??
          previous.selfAssessments[e.period] ??
          Object.entries(previous.selfAssessments).find(
            ([k, a]) => parseSchoolYear(k) === yr && Boolean(a.submittedAt),
          )?.[1];
        if (
          !assessment?.submittedAt ||
          assessment.ratings.some((r) => r == null)
        )
          throw new AppError(
            "The student must submit their self-assessment first.",
          );
        if ([e.strengths, e.improvement, e.nextSteps].some((v) => !v.trim()))
          throw new AppError("Complete all manager feedback fields.");
        e.selfAssessment = {
          ratings: assessment.ratings as number[],
          submittedAt: assessment.submittedAt,
          comments: assessment.comments,
        };
        e.academicYear = yr;
        e.schoolYear = schoolYearKey(yr);
        e.publishedAt = now;
        e.reviewer = actor.name;
        e.reviews = [];
        const student = toStudent(rows[0], actor.role);
        e.accomplishments = student.quads[e.period]?.accomplishments ?? "";
        e.goals = previous.goals
          .filter((g) => g.academicYear === e.academicYear)
          .map((g) => ({ title: g.title, progress: g.progress }));
      }
    }
    // JSON roundtrip omits optional undefined properties before Prisma persistence.
    const clean = JSON.parse(JSON.stringify(next)) as Prisma.InputJsonValue;
    const saved = await repo.save(studentId, clean, version);
    await repo.audit(actor.id, studentId);
    return {
      version: saved.version,
      data: {
        ...next,
        evaluationDrafts: actor.role === "STUDENT" ? {} : next.evaluationDrafts,
      } as Development,
    };
  });
}
