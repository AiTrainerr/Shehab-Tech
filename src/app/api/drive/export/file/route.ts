import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getTransformedCloudinaryUrl } from "@/lib/audio-url"
import {
  assertFolderUnderParent,
  driveErrorResponse,
  driveParentFolderId,
  isDeadCloudinaryUrl,
  isDriveConfigured,
  missingDriveConfig,
  uploadFile,
} from "@/lib/drive"
import { requireDriveAdmin } from "@/lib/drive-auth"

export const runtime = "nodejs"
export const maxDuration = 60

const MIME: Record<string, string> = {
  WAV: "audio/wav",
  FLAC: "audio/flac",
  MP3: "audio/mpeg",
}

// Step 2 of the export: one recording per request. The browser drives this in a loop and
// shows the progress, so a whole speaker never has to fit inside a single function call.
export async function POST(request: NextRequest) {
  const auth = await requireDriveAdmin()
  if ("response" in auth) return auth.response

  let body: { projectId?: string; userId?: string; order?: number; folderId?: string; name?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
  }
  const { projectId, userId, order, folderId, name } = body
  if (!projectId || !userId || typeof order !== "number" || !folderId || !name) {
    return NextResponse.json({ error: "Missing projectId, userId, order, folderId or name" }, { status: 400 })
  }
  if (/[\\/]/.test(name) || name.length > 200 || name.startsWith(".")) {
    return NextResponse.json({ error: "Invalid file name" }, { status: 400 })
  }

  if (!isDriveConfigured()) {
    return NextResponse.json(
      { error: "Drive export is not configured yet. Missing: " + missingDriveConfig().join(", ") + ".", notConfigured: true },
      { status: 503 }
    )
  }

  try {
    const parentId = driveParentFolderId()

    const sentence = await prisma.projectSentence.findFirst({
      where: { projectId, order },
      include: { recordings: { where: { userId } } },
    })
    const rec = sentence?.recordings[0]
    if (!sentence || !rec) {
      return NextResponse.json({ status: "failed", error: "Recording not found for that sentence." }, { status: 404 })
    }
    if (isDeadCloudinaryUrl(rec.fileUrl)) {
      return NextResponse.json({
        status: "skipped",
        reason: "Stored on the retired Cloudinary cloud (diajzedxs), which is disabled.",
      })
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { audioFormat: true, sampleRate: true },
    })
    if (!project) return NextResponse.json({ status: "failed", error: "Project not found." }, { status: 404 })

    const format = (project.audioFormat || "WAV").toUpperCase()
    const sampleRate = project.sampleRate || rec.sampleRate || 44100
    const fetchUrl = getTransformedCloudinaryUrl(rec.fileUrl, format, sampleRate)

    let audioRes: Response
    try {
      audioRes = await fetch(fetchUrl, { cache: "no-store", signal: AbortSignal.timeout(25_000) })
    } catch (e: any) {
      return NextResponse.json({
        status: "failed",
        error: `Could not reach Cloudinary for this file (${e?.name === "TimeoutError" ? "timed out" : "network error"}).`,
      })
    }
    if (!audioRes.ok) {
      return NextResponse.json({
        status: "failed",
        error: `Cloudinary returned HTTP ${audioRes.status} for this recording.`,
      })
    }
    const contentType = (audioRes.headers.get("content-type") || "").toLowerCase()
    if (contentType.startsWith("image/") || contentType.includes("text/html")) {
      return NextResponse.json({
        status: "failed",
        error: `Cloudinary returned ${contentType} instead of audio, so the file was not uploaded.`,
      })
    }
    const buffer = Buffer.from(await audioRes.arrayBuffer())
    if (buffer.byteLength < 1024) {
      return NextResponse.json({ status: "failed", error: `The downloaded file is only ${buffer.byteLength} bytes.` })
    }
    if (format === "WAV" && buffer.subarray(0, 4).toString("ascii") !== "RIFF") {
      return NextResponse.json({
        status: "failed",
        error: "The downloaded file is not a valid WAV (no RIFF header), so it was not uploaded.",
      })
    }

    await assertFolderUnderParent(folderId, parentId)

    const uploaded = await uploadFile({
      name,
      buffer,
      mimeType: MIME[format] || "application/octet-stream",
      folderId,
    })

    return NextResponse.json({
      status: "uploaded",
      driveFileId: uploaded.id,
      name: uploaded.name,
      size: uploaded.size,
    })
  } catch (e: any) {
    const info = driveErrorResponse(e)
    return NextResponse.json(
      { status: "failed", error: info.message, notConfigured: info.notConfigured, notConnected: info.notConnected },
      { status: info.status }
    )
  }
}
