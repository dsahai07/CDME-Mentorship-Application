import { describe, it, expect } from "vitest";
import {
  activeAssignment,
  canEditReflection,
  canManageAdmin,
  canReopen,
  canReview,
  canSeeManagerOnlyComments,
  canViewReflection,
  type Actor,
} from "../src/lib/policy";
import { monthDates, periodStatus, daysUntil } from "../src/lib/dates";
import { NoopDirectoryProvider } from "../src/modules/directory/providers/noop";
import { syncUserOnLogin } from "../src/modules/directory";
const student: Actor = { id: "student", role: "STUDENT", isActive: true },
  manager: Actor = { id: "manager", role: "MANAGER", isActive: true },
  admin: Actor = { id: "admin", role: "ADMIN", isActive: true };
const reflection = {
  studentId: student.id,
  status: "SUBMITTED",
  reviewStatus: "NOT_REVIEWED",
  reviewedById: manager.id,
};
const now = new Date("2026-10-09T12:00:00Z"),
  period = monthDates("2026-10");
describe("reflection policy", () => {
  it("allows owner, active mentor and admin only", () => {
    expect(canViewReflection(student, reflection, [])).toBe(true);
    expect(canViewReflection(manager, reflection, [manager.id])).toBe(true);
    expect(canViewReflection(manager, reflection, [])).toBe(false);
    expect(canViewReflection(admin, reflection, [])).toBe(true);
    expect(
      canViewReflection({ ...student, id: "another" }, reflection, []),
    ).toBe(false);
  });
  it("denies inactive accounts everywhere", () => {
    const inactive = { ...admin, isActive: false };
    expect(canManageAdmin(inactive)).toBe(false);
    expect(canViewReflection(inactive, reflection, [])).toBe(false);
    expect(canEditReflection(inactive, reflection, period, now)).toBe(false);
    expect(canReview(inactive, reflection, [])).toBe(false);
    expect(canSeeManagerOnlyComments(inactive, reflection, [])).toBe(false);
    expect(canReopen(inactive, reflection, [])).toBe(false);
  });
  it("permits edits after submit only while open and unreviewed", () => {
    expect(canEditReflection(student, reflection, period, now)).toBe(true);
    expect(
      canEditReflection(
        student,
        { ...reflection, reviewStatus: "REVIEWED" },
        period,
        now,
      ),
    ).toBe(false);
    expect(
      canEditReflection(
        student,
        { ...reflection, reviewStatus: "FOLLOW_UP" },
        period,
        now,
      ),
    ).toBe(false);
    expect(
      canEditReflection(
        student,
        reflection,
        { ...period, statusOverride: "CLOSED" },
        now,
      ),
    ).toBe(false);
    expect(canEditReflection(manager, reflection, period, now)).toBe(false);
    expect(
      canEditReflection(
        admin,
        reflection,
        { ...period, statusOverride: "CLOSED" },
        now,
      ),
    ).toBe(true);
  });
  it("enforces reviewer-only reopening and active assignment", () => {
    expect(canReopen(manager, reflection, [manager.id])).toBe(true);
    expect(
      canReopen(manager, { ...reflection, reviewedById: "other" }, [
        manager.id,
      ]),
    ).toBe(false);
    expect(canReopen(manager, reflection, [])).toBe(false);
    expect(canReopen(admin, reflection, [])).toBe(true);
  });
  it("never shows private notes to the subject, even a privileged subject", () => {
    expect(canSeeManagerOnlyComments(student, reflection, [])).toBe(false);
    expect(
      canSeeManagerOnlyComments({ ...student, role: "ADMIN" }, reflection, []),
    ).toBe(false);
    expect(canSeeManagerOnlyComments(manager, reflection, [manager.id])).toBe(
      true,
    );
    expect(canSeeManagerOnlyComments(manager, reflection, [])).toBe(false);
    expect(canSeeManagerOnlyComments(admin, reflection, [])).toBe(true);
  });
  it("only reviews submitted reflections and prevents self-review", () => {
    expect(canReview(manager, reflection, [manager.id])).toBe(true);
    expect(
      canReview(manager, { ...reflection, status: "DRAFT" }, [manager.id]),
    ).toBe(false);
    expect(canReview({ ...student, role: "ADMIN" }, reflection, [])).toBe(
      false,
    );
  });
  it("handles future assignment starts and ends", () => {
    expect(
      activeAssignment(
        { startDate: new Date(+now - 1000), endDate: new Date(+now + 1000) },
        now,
      ),
    ).toBe(true);
    expect(
      activeAssignment(
        { startDate: new Date(+now + 1000), endDate: null },
        now,
      ),
    ).toBe(false);
    expect(
      activeAssignment({ startDate: new Date(+now - 1000), endDate: now }, now),
    ).toBe(false);
  });
});
describe("Eastern-time periods", () => {
  it("stores local midnight and local due time in UTC across DST", () => {
    expect(monthDates("2026-03").opensAt.toISOString()).toBe(
      "2026-03-01T05:00:00.000Z",
    );
    expect(monthDates("2026-03").dueAt.toISOString()).toBe(
      "2026-04-01T03:59:59.999Z",
    );
    expect(monthDates("2026-11").dueAt.toISOString()).toBe(
      "2026-12-01T04:59:59.999Z",
    );
  });
  it("handles leap years, offsets, countdowns and overrides", () => {
    expect(monthDates("2028-02").dueAt.toISOString()).toBe(
      "2028-03-01T04:59:59.999Z",
    );
    expect(monthDates("2026-10", 1).dueAt.toISOString()).toBe(
      "2026-11-02T04:59:59.999Z",
    );
    expect(daysUntil(period.dueAt, now)).toBe(22);
    expect(periodStatus(period, now)).toBe("OPEN");
    expect(periodStatus(period, new Date("2026-11-02"))).toBe("CLOSED");
    expect(
      periodStatus(
        { ...period, statusOverride: "OPEN" },
        new Date("2026-11-02"),
      ),
    ).toBe("OPEN");
  });
});
it("directory off mode returns no profile and performs no writes", async () => {
  expect(await new NoopDirectoryProvider().getProfile()).toBeNull();
  expect(
    await syncUserOnLogin({ entraOid: "an-oid" }, "not-stored"),
  ).toBeNull();
});
