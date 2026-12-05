import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { buildPersonNames } from "@/lib/naming"
import {
  driveErrorResponse,
  driveParentFolderId,
  ensureFolder,
  isDeadCloudinaryUrl,
  isDriveConfigured,
  listFolderFiles,
  missingDriveConfig,
} from "@/lib/drive"
import { requireDriveAdmin } from "@/lib/drive-auth"

export const runtime = "nodejs"
export const maxDuration = 60

export type DrivePlanFile = { order: number; name: string; size: number }

export type DrivePlanSpeaker = {
  userId: string
  speakerCode: string
  folder: string
  folderId: string
  folderUrl: string
  total: number
  pending: number
  already: number
  skipped: number
  files: DrivePlanFile[]
  skippedFiles: { name: string; reason: string }[]
}

// FULL and ANONYMOUS folder templates start with [speakerCode]; a custom template may
// contain it too. When the template needs the code and the speaker has none, the folder
// would silently lose it (and two speakers could collide in one folder), so the plan
// refuses to create it.
function folderTemplateNeedsSpeakerCode(zipNamingRule: string | null | undefined): boolean {
  const rule = zipNamingRule || "FULL"
  if (rule === "FULL" || rule === "ANONYMOUS") return true
  if (rule === "SPEAKER_ONLY") return false
  return rule.includes("[speakerCode]")
}

// Step 1 of the export: work out what has to be uploaded, create the speaker folder and
// list what is already there. No audio is transferred here.
export async function POST(request: NextRequest) {
  const auth = await requireDriveAdmin()
  if ("response" in auth) return auth.response

  let body: { projectId?: string; userIds?: string[] }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
  }
  const projectId = body.projectId
  const userIds = Array.isArray(body.userIds) ? body.userIds.filter((v): v is string => typeof v === "string") : []
  if (!projectId) return NextResponse.json({ error: "Missing projectId" }, { status: 400 })
  if (userIds.length === 0) return NextResponse.json({ error: "Select at least one speaker" }, { status: 400 })
  if (userIds.length > 200) return NextResponse.json({ error: "Too many speakers in one request (max 200)" }, { status: 400 })

  if (!isDriveConfigured()) {
    return NextResponse.json(
      { error: "Drive export is not configured yet. Missing: " + missingDriveConfig().join(", ") + ".", notConfigured: true },
      { status: 503 }
    )
  }

  try {
    const parentId = driveParentFolderId()
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        title: true,
        namingRule: true,
        audioFormat: true,
        zipNamingRule: true,
        customFileNaming: true,
      },
    })
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 })

    const speakers: DrivePlanSpeaker[] = []

    for (const userId of userIds) {
      const candidate = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, firstName: true, lastName: true, age: true, gender: true },
      })
      if (!candidate) {
        speakers.push({
          userId, speakerCode: "", folder: "", folderId: "", folderUrl: "",
          total: 0, pending: 0, already: 0, skipped: 0, files: [],
          skippedFiles: [{ name: "(unknown speaker)", reason: "This user no longer exists." }],
        })
        continue
      }

      const sentences = await prisma.projectSentence.findMany({
        where: { projectId },
        orderBy: { order: "asc" },
        include: { recordings: { where: { userId } } },
      })
      const recorded = sentences.filter((s) => s.recordings.length > 0)

      const appRecord = await prisma.application.findUnique({
        where: { projectId_userId: { projectId, userId } },
        select: { speakerCode: true },
      })
      const effectiveSpeakerCode =
        appRecord?.speakerCode && appRecord.speakerCode !== "G_PENDING"
          ? appRecord.speakerCode
          : recorded[0]?.speakerCode && recorded[0].speakerCode !== "G_PENDING"
            ? recorded[0].speakerCode
            : ""

      const built = buildPersonNames(
        project as any,
        {
          speakerCode: effectiveSpeakerCode,
          firstName: candidate.firstName,
          lastName: candidate.lastName,
          gender: candidate.gender,
          age: candidate.age,
        },
        recorded.map((s) => ({ order: s.order, audioId: s.audioId, text: s.text })),
        project.audioFormat || "WAV"
      )

      if (recorded.length === 0) {
        speakers.push({
          userId, speakerCode: effectiveSpeakerCode, folder: built.folder,
          folderId: "", folderUrl: "", total: 0, pending: 0, already: 0, skipped: 0, files: [],
          skippedFiles: [{ name: "(no recordings)", reason: "This speaker has not recorded anything for this project." }],
        })
        continue
      }

      if (!effectiveSpeakerCode && folderTemplateNeedsSpeakerCode(project.zipNamingRule)) {
        speakers.push({
          userId,
          speakerCode: "",
          folder: built.folder,
          folderId: "",
          folderUrl: "",
          total: recorded.length,
          pending: 0,
          already: 0,
          skipped: 0,
          files: [],
          skippedFiles: [
            {
              name: "(no speaker code)",
              reason:
                "This speaker has no speaker code and no Application row for this project, so the folder would be created without one. Assign a speaker code (or create the application) and export again.",
            },
          ],
        })
        continue
      }

      const folder = await ensureFolder(built.folder, parentId)
      const existing = await listFolderFiles(folder.id)

      const files: DrivePlanFile[] = []
      const skippedFiles: { name: string; reason: string }[] = []
      let already = 0

      recorded.forEach((sentence, index) => {
        const rec = sentence.recordings[0]
        const name = built.files[index]
        if (isDeadCloudinaryUrl(rec.fileUrl)) {
          skippedFiles.push({
            name,
            reason: "Stored on the retired Cloudinary cloud (diajzedxs), which is disabled. The file can no longer be downloaded.",
          })
          return
        }
        if (existing.has(name)) { already++; return }
        files.push({ order: sentence.order, name, size: rec.fileSize || 0 })
      })

      speakers.push({
        userId,
        speakerCode: effectiveSpeakerCode,
        folder: built.folder,
        folderId: folder.id,
        folderUrl: `https://drive.google.com/drive/folders/${folder.id}`,
        total: recorded.length,
        pending: files.length,
        already,
        skipped: skippedFiles.length,
        files,
        skippedFiles,
      })
    }

    return NextResponse.json({ ok: true, parentFolderId: parentId, speakers })
  } catch (e: any) {
    const info = driveErrorResponse(e)
    return NextResponse.json({ error: info.message, notConfigured: info.notConfigured, notConnected: info.notConnected }, { status: info.status })
  }
}
