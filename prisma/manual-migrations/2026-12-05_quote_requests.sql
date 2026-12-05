-- Quote requests submitted from the "Request a Quote" form on the landing page.
-- Apply this to the database BEFORE deploying the branch that shows the form.
-- It only creates a new table; it changes nothing that already exists.

CREATE TABLE IF NOT EXISTS "QuoteRequest" (
  "id"        TEXT NOT NULL,
  "company"   TEXT NOT NULL,
  "email"     TEXT NOT NULL,
  "languages" TEXT NOT NULL,
  "dataType"  TEXT NOT NULL,
  "volume"    TEXT,
  "deadline"  TEXT,
  "notes"     TEXT,
  "status"    TEXT NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuoteRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "QuoteRequest_createdAt_idx" ON "QuoteRequest"("createdAt");
