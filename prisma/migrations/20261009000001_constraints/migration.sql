ALTER TABLE "MentorAssignment" ADD CONSTRAINT "assignment_not_self" CHECK ("studentId" <> "managerId");
ALTER TABLE "MentorAssignment" ADD CONSTRAINT "assignment_dates" CHECK ("endDate" IS NULL OR "endDate" >= "startDate");
ALTER TABLE "ReviewPeriod" ADD CONSTRAINT "period_dates" CHECK ("dueAt" > "opensAt");
ALTER TABLE "ReviewPeriod" ADD CONSTRAINT "period_first_of_month" CHECK (EXTRACT(DAY FROM "month") = 1);
ALTER TABLE "User" ADD CONSTRAINT "email_lowercase" CHECK ("email" = lower("email"));
CREATE UNIQUE INDEX "one_unended_primary" ON "MentorAssignment" ("studentId") WHERE "isPrimary" = true AND "endDate" IS NULL;
-- A time-dependent now() predicate cannot be indexed. Validate overlapping
-- primary intervals as well, including assignments with future end dates.
CREATE FUNCTION validate_primary_assignment() RETURNS trigger AS $$
BEGIN
  IF NEW."isPrimary" THEN
    PERFORM pg_advisory_xact_lock(hashtext(NEW."studentId"));
    IF EXISTS (SELECT 1 FROM "MentorAssignment" a WHERE a."studentId" = NEW."studentId" AND a."isPrimary" AND a.id <> NEW.id AND tsrange(a."startDate", a."endDate", '[)') && tsrange(NEW."startDate", NEW."endDate", '[)')) THEN
      RAISE EXCEPTION 'Primary mentor intervals cannot overlap' USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "primary_assignment_intervals" BEFORE INSERT OR UPDATE ON "MentorAssignment" FOR EACH ROW EXECUTE FUNCTION validate_primary_assignment();
