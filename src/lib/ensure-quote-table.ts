// Creates and upgrades the QuoteRequest table the first time it is needed.
//
// The repo has no Prisma migration history (the database is maintained with `prisma db push`
// and one-off scripts), so no migration runner is wired into the build. Instead the DDL runs
// here, once per server process, before the table is used.
//
// Every statement is idempotent and every statement runs on its own, so the table can be
// fresh (the CREATE makes it with all columns) or already exist from an earlier deploy
// (the ALTERs add the columns it is missing). Afterwards the columns the code depends on
// are verified; if one is still missing the ensure throws, so the caller logs a loud error
// instead of quietly writing rows without the abuse flags.

import { prisma } from "@/lib/prisma"

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS "QuoteRequest" (
  "id"         TEXT NOT NULL,
  "company"    TEXT NOT NULL,
  "email"      TEXT NOT NULL,
  "languages"  TEXT NOT NULL,
  "dataType"   TEXT NOT NULL,
  "volume"     TEXT,
  "deadline"   TEXT,
  "notes"      TEXT,
  "status"     TEXT NOT NULL DEFAULT 'NEW',
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ipHash"     TEXT,
  "flagged"    BOOLEAN NOT NULL DEFAULT false,
  "flagReason" TEXT,
  CONSTRAINT "QuoteRequest_pkey" PRIMARY KEY ("id")
)`

// For a table that an earlier deploy already created without the abuse columns.
const ADD_COLUMNS = [
  `ALTER TABLE "QuoteRequest" ADD COLUMN IF NOT EXISTS "ipHash" TEXT`,
  `ALTER TABLE "QuoteRequest" ADD COLUMN IF NOT EXISTS "flagged" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "QuoteRequest" ADD COLUMN IF NOT EXISTS "flagReason" TEXT`,
]

const CREATE_INDEXES = [
  `CREATE INDEX IF NOT EXISTS "QuoteRequest_createdAt_idx" ON "QuoteRequest"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "QuoteRequest_ipHash_createdAt_idx" ON "QuoteRequest"("ipHash","createdAt")`,
]

// Every column the Prisma model and the abuse checks rely on.
const REQUIRED_COLUMNS = [
  "id",
  "company",
  "email",
  "languages",
  "dataType",
  "volume",
  "deadline",
  "notes",
  "status",
  "createdAt",
  "ipHash",
  "flagged",
  "flagReason",
]

let ensured = false
let inflight: Promise<void> | null = null

async function applyAll(): Promise<void> {
  const statements: { label: string; sql: string }[] = [
    { label: "create table", sql: CREATE_TABLE },
    ...ADD_COLUMNS.map((sql, i) => ({ label: `add column ${i + 1}`, sql })),
    ...CREATE_INDEXES.map((sql, i) => ({ label: `create index ${i + 1}`, sql })),
  ]

  const failed: string[] = []
  for (const { label, sql } of statements) {
    try {
      await prisma.$executeRawUnsafe(sql)
    } catch (e: any) {
      // Keep going: one failing statement must not leave the rest unapplied. The column
      // check below decides whether the table is actually usable.
      failed.push(label)
      console.error(`[quote-ensure] ${label} failed:`, e?.message || e)
    }
  }

  const rows = await prisma.$queryRaw<{ column_name: string }[]>`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'QuoteRequest'
  `
  const present = new Set(rows.map((r) => r.column_name))
  const missing = REQUIRED_COLUMNS.filter((c) => !present.has(c))
  if (missing.length > 0) {
    throw new Error(
      `[quote-ensure] QuoteRequest is missing required columns: ${missing.join(", ")}` +
        (failed.length ? ` (failed statements: ${failed.join(", ")})` : "")
    )
  }
}

export function ensureQuoteRequestTable(): Promise<void> {
  if (ensured) return Promise.resolve()
  if (!inflight) {
    inflight = (async () => {
      try {
        await applyAll()
        ensured = true
      } finally {
        // On failure `ensured` stays false, so the next request tries again.
        inflight = null
      }
    })()
  }
  return inflight
}
