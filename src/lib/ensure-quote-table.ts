// Creates the QuoteRequest table the first time it is needed.
//
// The repo has no Prisma migration history (the database is maintained with `prisma db push`
// and one-off scripts), so a migration runner is not wired into the build. Instead the two
// statements from prisma/manual-migrations/2026-12-05_quote_requests.sql are executed here,
// once per server process, before the table is used. Both statements are idempotent
// (IF NOT EXISTS), so running them again is a no-op and nothing existing is touched.

import { prisma } from "@/lib/prisma"

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "QuoteRequest" (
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
   )`,
  `CREATE INDEX IF NOT EXISTS "QuoteRequest_createdAt_idx" ON "QuoteRequest"("createdAt")`,
]

let ensured = false
let inflight: Promise<void> | null = null

export function ensureQuoteRequestTable(): Promise<void> {
  if (ensured) return Promise.resolve()
  if (!inflight) {
    inflight = (async () => {
      try {
        for (const statement of STATEMENTS) {
          await prisma.$executeRawUnsafe(statement)
        }
        ensured = true
      } finally {
        // On failure `ensured` stays false, so the next request tries again.
        inflight = null
      }
    })()
  }
  return inflight
}
