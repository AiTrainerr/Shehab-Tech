"use server"

import { randomInt } from "crypto"
import { prisma } from "@/lib/prisma"
import { getApiUser } from "@/lib/api-auth"
import { createAuditLog } from "@/app/actions/audit"

type Row = { applicationId: string; name: string; email: string; status: string; speakerCode: string | null; newCode?: string }

// One-off helper: gives numeric speaker codes (start, start+1, ...) in RANDOM order to the
// applicants of a project that have no code yet. Never touches an existing code, never
// reuses one. dryRun (default) only returns the before-state and the proposed mapping.
export async function assignMissingSpeakerCodes(projectId: string, startCode: number, dryRun: boolean = true) {
  const caller = await getApiUser()
  if (!caller || !["ADMIN", "SUPER_ADMIN"].includes(caller.role)) {
    return { success: false as const, error: "Admins only" }
  }
  if (!Number.isInteger(startCode) || startCode < 1) return { success: false as const, error: "Bad start code" }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Same lock the normal approval uses, so nobody gets a code while this runs
      await tx.$executeRaw`SELECT id FROM "Project" WHERE id = ${projectId} FOR UPDATE`
      const apps = await tx.application.findMany({
        where: { projectId },
        select: { id: true, status: true, speakerCode: true, user: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: { createdAt: "asc" },
      })
      const before: Row[] = apps.map(a => ({
        applicationId: a.id,
        name: `${a.user.firstName} ${a.user.lastName}`.trim(),
        email: a.user.email,
        status: a.status,
        speakerCode: a.speakerCode,
      }))
      const batchCodes = await tx.projectSentence.findMany({
        where: { projectId, speakerCode: { not: null } },
        select: { speakerCode: true },
        distinct: ["speakerCode"],
      })
      if (batchCodes.length > 0) {
        return { success: false as const, error: "This project uses script batch codes; codes come from the script, not from this tool." }
      }

      const numeric = before
        .map(r => (r.speakerCode && /^\d+$/.test(r.speakerCode) ? parseInt(r.speakerCode, 10) : -1))
        .filter(n => n >= 0)
      let next = Math.max(startCode - 1, ...numeric) + 1

      const targets = before.filter(r => !r.speakerCode && r.status !== "REJECTED")
      // Fisher-Yates shuffle with crypto randomness
      for (let i = targets.length - 1; i > 0; i--) {
        const j = randomInt(i + 1)
        ;[targets[i], targets[j]] = [targets[j], targets[i]]
      }
      const mapping: Row[] = targets.map(t => ({ ...t, newCode: String(next++) }))

      if (!dryRun) {
        for (const m of mapping) {
          // where speakerCode is null: can never overwrite an existing code
          const res = await tx.application.updateMany({
            where: { id: m.applicationId, speakerCode: null },
            data: { speakerCode: m.newCode },
          })
          if (res.count !== 1) throw new Error("Application changed while assigning: " + m.applicationId)
        }
        // Verify inside the transaction: no duplicates among numeric codes
        const after = await tx.application.findMany({ where: { projectId, speakerCode: { not: null } }, select: { speakerCode: true } })
        const codes = after.map(a => a.speakerCode as string)
        if (new Set(codes).size !== codes.length) throw new Error("Duplicate codes detected, rolled back")
      }
      return { success: true as const, dryRun, before, mapping, skipped: before.filter(r => !r.speakerCode && r.status === "REJECTED").length }
    }, { timeout: 30000 })
    if (!dryRun && result.success) {
      try { await createAuditLog("ASSIGN_SPEAKER_CODES", `Assigned speaker codes from ${startCode} to applicants without a code in project ${projectId}`) } catch {}
    }
    return result
  } catch (e: any) {
    console.error("assignMissingSpeakerCodes error:", e)
    return { success: false as const, error: String(e?.message || e) }
  }
}
