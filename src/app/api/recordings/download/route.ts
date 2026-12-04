import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { cookies } from "next/headers"
import JSZip from "jszip"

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

    const zip = new JSZip()
    const usedNames = new Set<string>()

    const cleanFilename = (text: string) => {
      return text.trim().replace(/[\/\\:\*\?"<>\|]/g, "_").replace(/\s+/g, "_")
    }

    const getUniqueFilename = (baseName: string, ext: string) => {
      let candidateName = `${baseName}.${ext}`
      let counter = 1
      while (usedNames.has(candidateName.toLowerCase())) {
        candidateName = `${baseName}_${counter}.${ext}`
        counter++
      }
      usedNames.add(candidateName.toLowerCase())
      return candidateName
    }

    // Build the outer folder name based on zipNamingRule
    let genderForFolder = "N-A"
    if (candidate.gender) {
      const g = candidate.gender.toLowerCase()
      if (g === "male" || g === "ذكر") {
        genderForFolder = "male"
      } else if (g === "female" || g === "أنثى" || g === "انثى") {
        genderForFolder = "female"
      } else {
        genderForFolder = candidate.gender
      }
    }
    const ageFolderStr = candidate.age ? String(candidate.age) : "N-A"

    // Fetch the application's assigned speakerCode
    const appRecord = await prisma.application.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: targetUserId
        }
      },
      select: { speakerCode: true }
    })

    const effectiveSpeakerCode = (appRecord?.speakerCode && appRecord.speakerCode !== "G_PENDING") 
      ? appRecord.speakerCode 
      : (recorded[0]?.speakerCode && recorded[0].speakerCode !== "G_PENDING") 
        ? recorded[0].speakerCode 
        : ""

    // zipNamingRule controls the folder naming. 
    // Legacy mapping:
    // FULL         => [speakerCode]_[firstName]_[lastName]_[gender]_[age]
    // ANONYMOUS    => [speakerCode]_[gender]_[age]
    // SPEAKER_ONLY => [speakerCode]
    let outerFolderName: string
    let zipNamingRule = (project as any).zipNamingRule || "FULL"

    if (zipNamingRule === "FULL") {
      zipNamingRule = "[speakerCode]_[firstName]_[lastName]_[gender]_[age]"
    } else if (zipNamingRule === "ANONYMOUS") {
      zipNamingRule = "[speakerCode]_[gender]_[age]"
    } else if (zipNamingRule === "SPEAKER_ONLY") {
      zipNamingRule = effectiveSpeakerCode ? "[speakerCode]" : "[firstName]_[lastName]"
    }

    outerFolderName = zipNamingRule
      .replace(/\[speakerCode\]/g, effectiveSpeakerCode)
      .replace(/\[firstName\]/g, candidate.firstName || "")
      .replace(/\[lastName\]/g, candidate.lastName || "")
      .replace(/\[gender\]/g, genderForFolder !== "N-A" ? genderForFolder : "")
      .replace(/\[age\]/g, ageFolderStr !== "N-A" ? ageFolderStr : "")
    
    // Clean up invalid characters, multiple underscores, or leading/trailing underscores
    outerFolderName = outerFolderName
      .replace(/[\/\\:\*\?"<>\|]/g, "_")
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .trim()

    // Fallback if the naming rule resulted in empty string (e.g. SPEAKER_ONLY without a speakerCode)
    if (!outerFolderName) {
      outerFolderName = `${candidate.firstName || 'User'}_${candidate.lastName || 'Member'}`.replace(/[\/\\:\*\?"<>\|]/g, "_").replace(/_+/g, '_')
    }

    // Download each audio file and add to ZIP inside the outer folder
    await Promise.all(
      recorded.map(async (sentence, index) => {
        const rec = sentence.recordings[0]
        try {
          const targetFormat = (project.audioFormat || "WAV").toUpperCase()
          const targetSampleRate = (project as any).sampleRate || rec.sampleRate || 44100
          
          const fetchUrl = getTransformedCloudinaryUrl(rec.fileUrl, targetFormat, targetSampleRate)
          
          const res = await fetch(fetchUrl)
          const buffer = await res.arrayBuffer()
          
          const ext = targetFormat.toLowerCase()
          let innerFilename = ""
          
          const paddedOrder = String(sentence.order).padStart(3, '0')
          // Priority: customFileNaming > audioId from batch scripts > TEXT naming > SEQUENCE
          if (project.customFileNaming) {
            let customName = project.customFileNaming
            customName = customName.replace(/\[speakerCode\]/g, effectiveSpeakerCode)
            customName = customName.replace(/\[firstName\]/g, candidate.firstName || "")
            customName = customName.replace(/\[lastName\]/g, candidate.lastName || "")
            customName = customName.replace(/\[audioId\]/g, sentence.audioId || "NA")
            customName = customName.replace(/\[gender\]/g, genderForFolder !== "N-A" ? genderForFolder : "")
            customName = customName.replace(/\[age\]/g, ageFolderStr !== "N-A" ? ageFolderStr : "")
            customName = customName.replace(/\[order\]/g, paddedOrder)
            customName = customName.replace(/\[text\]/g, cleanFilename(sentence.text).slice(0, 30))
            
            customName = cleanFilename(customName).replace(/_+/g, '_').replace(/^_|_$/g, '')
            if (!customName) customName = sentence.audioId || paddedOrder
            innerFilename = getUniqueFilename(customName, ext)
          } else if (sentence.audioId) {
            // Use the Audio ID from the batch script as the filename (e.g., N0001.wav)
            innerFilename = getUniqueFilename(sentence.audioId, ext)
          } else if (project.namingRule === "TEXT") {
            const baseName = cleanFilename(sentence.text).slice(0, 80)
            innerFilename = getUniqueFilename(baseName, ext)
          } else {
            // SEQUENCE fallback (001, 002, 003...)
            innerFilename = `${paddedOrder}.${ext}`
          }

          // Place file inside the outer folder: FolderName/filename
          zip.file(`${outerFolderName}/${innerFilename}`, buffer)
        } catch (e) {
          console.error(`Failed to fetch recording for sentence ${sentence.id}:`, e)
        }
      })
    )

    const zipBuffer = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" })

    // ZIP filename = same as the outer folder name + .zip
    const zipFilename = `${outerFolderName}.zip`
    const sanitizedFilename = zipFilename.replace(/"/g, '')
    const encodedFilename = encodeURIComponent(zipFilename)

    return new NextResponse(zipBuffer as any, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${sanitizedFilename}"; filename*=UTF-8''${encodedFilename}`,
        "Content-Length": zipBuffer.byteLength.toString(),
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        "Pragma": "no-cache",
        "Expires": "0"
      }
    })
  } catch (e) {
    console.error("ZIP generation error:", e)
    return NextResponse.json({ error: "Failed to generate ZIP" }, { status: 500 })
  }
}
