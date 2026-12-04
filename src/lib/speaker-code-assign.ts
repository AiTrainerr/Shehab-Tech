// Single place that decides the next speaker code for a project.
// Used when an application becomes ACCEPTED, whether that happens by a manual
// approval or automatically (project.autoApprove).
// The caller MUST lock the project row first (SELECT ... FOR UPDATE) inside the
// same transaction, so two approvals at the same moment cannot get one code.

import { extractStartCode } from "@/lib/naming"

export async function assignNextSpeakerCode(tx: any, projectId: string): Promise<string> {
  const batchSentences = await tx.projectSentence.findMany({
    where: { projectId, speakerCode: { not: null } },
    select: { speakerCode: true },
    distinct: ["speakerCode"],
  })

  if (batchSentences.length > 0) {
    const allBatchCodes: string[] = batchSentences.map((s: any) => s.speakerCode)
    const assignedApps = await tx.application.findMany({
      where: { projectId, speakerCode: { not: null } },
      select: { speakerCode: true },
    })
    const assignedSentences = await tx.projectSentence.findMany({
      where: { projectId, assignedUserId: { not: null }, speakerCode: { not: null } },
      select: { speakerCode: true },
    })
    const assignedCodes = [
      ...assignedApps.map((a: any) => a.speakerCode),
      ...assignedSentences.map((s: any) => s.speakerCode),
    ]
    const availableCode = allBatchCodes.find(code => !assignedCodes.includes(code))
    return availableCode || `NO_CODE_AVAILABLE_TEMP_${Date.now()}`
  }

  // Optional numeric codes: the template token [start:2006] makes codes 2006, 2007, ...
  const projNaming = await tx.project.findUnique({
    where: { id: projectId },
    select: { customFileNaming: true, zipNamingRule: true },
  })
  const startCode = extractStartCode(projNaming?.customFileNaming, projNaming?.zipNamingRule)
  if (startCode !== null) {
    const numericApps = await tx.application.findMany({
      where: { projectId, speakerCode: { not: null } },
      select: { speakerCode: true },
    })
    const used = numericApps
      .map((a: any) => (a.speakerCode && /^\d+$/.test(a.speakerCode)) ? parseInt(a.speakerCode, 10) : -1)
      .filter((n: number) => n >= 0)
    const next = used.length > 0 ? Math.max(startCode - 1, ...used) + 1 : startCode
    return String(next)
  }

  const lastApp = await tx.application.findFirst({
    where: { projectId, speakerCode: { not: null } },
    orderBy: { speakerCode: "desc" },
  })
  let nextNumber = 1
  if (lastApp && lastApp.speakerCode) {
    const match = lastApp.speakerCode.match(/G(\d+)/)
    if (match) nextNumber = parseInt(match[1]) + 1
  }
  return `G${nextNumber.toString().padStart(4, "0")}`
}
