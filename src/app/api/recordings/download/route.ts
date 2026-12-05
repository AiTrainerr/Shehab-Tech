import { buildPersonNames } from "@/lib/naming"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { cookies } from "next/headers"
import { buildZipStream } from "@/lib/zip-stream"

function getTransformedCloudinaryUrl(url: string, format: string, sampleRate?: number) {
  let transformedUrl = url
  
  // 1. Change extension at the end of the URL to match the target format
  const targetExt = format.toLowerCase()
  const lastDotIdx = transformedUrl.lastIndexOf(".")
  if (lastDotIdx !== -1) {
    transformedUrl = transformedUrl.substring(0, lastDotIdx) + "." + targetExt
  }
  
  // 2. Remove any existing af_xxx/ or ar_xxx/ transformation right after /upload/
  transformedUrl = transformedUrl.replace(/\/upload\/(af_\d+|ar_\d+)\//, "/upload/")

  // 3. Insert the new audio frequency transformation if sampleRate is provided
  if (sampleRate) {
    const uploadPattern = "/upload/"
    const uploadIdx = transformedUrl.indexOf(uploadPattern)
    if (uploadIdx !== -1) {
      const insertionPoint = uploadIdx + uploadPattern.length
      transformedUrl = 
        transformedUrl.substring(0, insertionPoint) + 
        `af_${sampleRate}/` + 
        transformedUrl.substring(insertionPoint)
    }
  }
  
  return transformedUrl
}

// A 405-file WAV archive takes about a minute to assemble; the response is streamed,
// so the browser starts receiving files immediately.
export const maxDuration = 300

export async function GET(request: NextRequest) {
  const projectId = request.nextUrl.searchParams.get("projectId")
  if (!projectId) return NextResponse.json({ error: "Missing projectId" }, { status: 400 })

  const cookieStore = await cookies()
  const userIdFromCookie = cookieStore.get("userId")?.value
  if (!userIdFromCookie) return NextResponse.json({ error: "Not logged in" }, { status: 401 })

  try {
    // Fetch logged in user to check role
    const loggedInUser = await prisma.user.findUnique({
      where: { id: userIdFromCookie },
      select: { role: true, canReviewQC: true }
    })
    if (!loggedInUser) return NextResponse.json({ error: "User not found" }, { status: 404 })

    // Only admins and moderators can download - freelancers (MEMBER) cannot
    const isAllowed = 
      loggedInUser.role === "ADMIN" || 
      loggedInUser.role === "SUPER_ADMIN" || 
      loggedInUser.role === "QC_REVIEWER" || 
      (loggedInUser.role === "MODERATOR" && loggedInUser.canReviewQC);

    if (!isAllowed) {
      return NextResponse.json({ error: "Access denied. Only admins can download recordings." }, { status: 403 })
    }

    const targetUserId = request.nextUrl.searchParams.get("userId") || userIdFromCookie


    // Get candidate details
    const candidate = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, firstName: true, lastName: true, age: true, gender: true }
    })
    if (!candidate) return NextResponse.json({ error: "Candidate not found" }, { status: 404 })

    // Get project settings
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { title: true, namingRule: true, audioFormat: true, zipNamingRule: true, customFileNaming: true, sampleRate: true }
    })
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 })

    // Get all sentences with this user's recordings
    const sentences = await prisma.projectSentence.findMany({
      where: { projectId },
      orderBy: { order: "asc" },
      include: {
        recordings: { where: { userId: targetUserId } }
      }
    })

    const recorded = sentences.filter(s => s.recordings.length > 0)
    if (recorded.length === 0) {
      return NextResponse.json({ error: "No recordings found" }, { status: 404 })
    }


    // Fetch the application's assigned speakerCode
    const appRecord = await prisma.application.findUnique({
      where: { projectId_userId: { projectId, userId: targetUserId } },
      select: { speakerCode: true }
    })

    const effectiveSpeakerCode = (appRecord?.speakerCode && appRecord.speakerCode !== "G_PENDING")
      ? appRecord.speakerCode
      : (recorded[0]?.speakerCode && recorded[0].speakerCode !== "G_PENDING")
        ? recorded[0].speakerCode
        : ""
    const built = buildPersonNames(
      project as any,
      { speakerCode: effectiveSpeakerCode, firstName: candidate.firstName, lastName: candidate.lastName, gender: candidate.gender, age: candidate.age },
      recorded.map(r => ({ order: r.order, audioId: r.audioId, text: r.text })),
      (project.audioFormat || "WAV")
    )
    const outerFolderName = built.folder

    // Each file is fetched from Cloudinary as it is written to the stream, a few at a
    // time, so the first file reaches the browser in about a second instead of after
    // the whole archive is built in memory.
    const targetFormat = (project.audioFormat || "WAV").toUpperCase()
    const items = recorded.map((sentence, index) => {
      const rec = sentence.recordings[0]
      const targetSampleRate = (project as any).sampleRate || rec.sampleRate || 44100
      return {
        name: `${outerFolderName}/${built.files[index]}`,
        get: async () => {
          try {
            const fetchUrl = getTransformedCloudinaryUrl(rec.fileUrl, targetFormat, targetSampleRate)
            const res = await fetch(fetchUrl)
            if (!res.ok) {
              console.error(`Recording fetch failed for sentence ${sentence.id}: HTTP ${res.status}`)
              return null
            }
            return new Uint8Array(await res.arrayBuffer())
          } catch (e) {
            console.error(`Failed to fetch recording for sentence ${sentence.id}:`, e)
            return null
          }
        },
      }
    })

    const stream = buildZipStream(items, { concurrency: 6 })

    // ZIP filename = same as the outer folder name + .zip
    const zipFilename = `${outerFolderName}.zip`
    const sanitizedFilename = zipFilename.replace(/"/g, '')
    const encodedFilename = encodeURIComponent(zipFilename)

    return new Response(stream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${sanitizedFilename}"; filename*=UTF-8''${encodedFilename}`,
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
        "X-Accel-Buffering": "no"
      }
    })
  } catch (e) {
    console.error("ZIP generation error:", e)
    return NextResponse.json({ error: "Failed to generate ZIP" }, { status: 500 })
  }
}
