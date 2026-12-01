CREATE TABLE "ReflectionAttachment" (
  "id" TEXT NOT NULL,
  "reflectionId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "data" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ReflectionAttachment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReflectionAttachment_reflectionId_fkey" FOREIGN KEY ("reflectionId") REFERENCES "Reflection"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ReflectionAttachment_reflectionId_createdAt_idx" ON "ReflectionAttachment"("reflectionId", "createdAt");
