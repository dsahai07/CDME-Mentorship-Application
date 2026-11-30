ALTER TYPE "Role" ADD VALUE 'MANAGEMENT_ADMIN';
ALTER TYPE "Role" ADD VALUE 'RESEARCHER';
ALTER TABLE "Reflection" ADD COLUMN "originalSubmission" JSONB;
CREATE TABLE "StudentDevelopment" (
  "studentId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "data" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "ReflectionReview" (
  "id" TEXT PRIMARY KEY,
  "reflectionId" TEXT NOT NULL REFERENCES "Reflection"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reviewerId" TEXT NOT NULL,
  "reviewerName" TEXT NOT NULL,
  "reviewerRole" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ReflectionReview_reflectionId_createdAt_idx" ON "ReflectionReview"("reflectionId", "createdAt");
-- Snapshot existing answers without inferring an approval or an academic year.
UPDATE "Reflection" r SET "originalSubmission" = (
  SELECT jsonb_agg(jsonb_build_object('label', a."promptLabelSnapshot", 'key', p."key", 'body', a."body") ORDER BY p."sortOrder")
  FROM "ReflectionAnswer" a JOIN "Prompt" p ON p."id" = a."promptId" WHERE a."reflectionId" = r."id"
) WHERE r."status" = 'SUBMITTED';
