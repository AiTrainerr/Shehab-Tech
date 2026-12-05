-- Performance indexes for the slow read paths.
-- FILE ONLY: do not run automatically. Each statement uses CONCURRENTLY so it
-- can run on a live database without locking writes. Run with approval:
--   psql "$DATABASE_URL" -f prisma/manual-migrations/2026-12-05_perf_indexes.sql

-- Every "my recordings" lookup and the admin aggregate joins filter by user.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "VoiceRecording_userId_idx"
  ON "VoiceRecording" ("userId");

-- Nightly cleanup (/api/cron/cleanup-recordings) filters on expiresAt.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "VoiceRecording_expiresAt_idx"
  ON "VoiceRecording" ("expiresAt");

-- Every project page and export loads sentences for one project in order.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "ProjectSentence_projectId_order_idx"
  ON "ProjectSentence" ("projectId", "order");

-- Distribution by user.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "ProjectSentence_assignedUserId_idx"
  ON "ProjectSentence" ("assignedUserId");

-- Applications are read by user in several admin screens.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Application_userId_idx"
  ON "Application" ("userId");

-- Notification bell polls by user, newest first.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Notification_userId_createdAt_idx"
  ON "Notification" ("userId", "createdAt" DESC);

-- Comments are loaded per project.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Comment_projectId_idx"
  ON "Comment" ("projectId");
