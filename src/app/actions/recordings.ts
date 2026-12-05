"use server"

import { prisma } from "@/lib/prisma"
import { getApiUser } from "@/lib/api-auth"
import { createClientServer } from "@/lib/supabase"
import { buildPersonNames } from "@/lib/naming"
import { uploadAudioToCloudinary, deleteFromCloudinary } from "@/lib/cloudinary"
import { createAuditLog } from "@/app/actions/audit"
import { revalidatePath } from "next/cache"
import { createNotification, createManyNotifications } from "@/app/actions/notifications"
import * as XLSX from "xlsx"

// ─── Admin: Upload script/sentences (Excel, CSV, TXT, or Manual) ─────────────
export async function uploadSentences(
  projectId: string,
  formData: FormData
) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } })
    if (dbUser?.role !== "ADMIN" && dbUser?.role !== "SUPER_ADMIN") {
      return { success: false, error: "Unauthorized" }
    }

    let sentences: string[] = []
    const mode = formData.get("mode") as string // "file" or "manual"

    if (mode === "manual") {
      const manualText = formData.get("manualText") as string
      if (!manualText || !manualText.trim()) {
        return { success: false, error: "Manual text is empty" }
      }
      // Split by newlines, filter empty lines
      sentences = manualText
        .split("\n")
        .map(s => s.trim())
        .filter(Boolean)
    } else {
      const file = formData.get("file") as File
      if (!file) return { success: false, error: "No file uploaded" }

      const name = file.name.toLowerCase()
      const buffer = Buffer.from(await file.arrayBuffer())

      if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
        const workbook = XLSX.read(buffer, { type: "buffer" })
        let allSentences: string[] = []
        
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName]
          const rows: any[] = XLSX.utils.sheet_to_json(sheet, { header: 1 })
          
          const sheetSentences = rows
            .map((row: any[]) => {
              for (const cell of row) {
                if (cell !== undefined && cell !== null && String(cell).trim()) {
                  return String(cell).trim()
                }
              }
              return null
            })
            .filter(Boolean) as string[]
            
          allSentences = [...allSentences, ...sheetSentences]
        }
        
        sentences = allSentences
      } else if (name.endsWith(".txt")) {
        const text = buffer.toString("utf-8")
        sentences = text
          .split("\n")
          .map(s => s.trim())
          .filter(Boolean)
      } else {
        return { success: false, error: "Unsupported file format. Please upload XLSX, CSV, or TXT." }
      }
    }

    if (sentences.length === 0) {
      return { success: false, error: "No sentences could be parsed." }
    }

    // Delete existing sentences for this project
    await prisma.projectSentence.deleteMany({ where: { projectId } })

    // Create new sentences
    await prisma.projectSentence.createMany({
      data: sentences.map((text, i) => ({
        projectId,
        text,
        order: i + 1
      }))
    })

    // Log the action
    await createAuditLog(
      "UPLOAD_SCRIPT",
      `Uploaded ${sentences.length} script sentences/texts for project ${projectId}`
    )

    revalidatePath(`/member/projects/${projectId}`)
    revalidatePath(`/admin/projects`)
    return { success: true, count: sentences.length }
  } catch (e: any) {
    console.error("Upload sentences error:", e)
    return { success: false, error: "Failed to process script file: " + e.message }
  }
}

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

// ─── Freelancer: Upload a single recording ────────────────────────────────
export async function uploadVoiceRecording(
  sentenceId: string,
  formData: FormData
) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const audioFile = formData.get("audio") as File
    if (!audioFile) return { success: false, error: "No audio file" }

    // Read audio specs passed from client validation
    const fileSize = parseInt(formData.get("fileSize") as string || "0")
    const duration = parseFloat(formData.get("duration") as string || "0")
    const audioFormat = formData.get("audioFormat") as string || "WAV"
    const sampleRate = parseInt(formData.get("sampleRate") as string || "44100")
    const bitDepth = parseInt(formData.get("bitDepth") as string || "16")
    const channels = formData.get("channels") as string || "MONO"

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { firstName: true, lastName: true, age: true, gender: true }
    })
    
    const sentence = await prisma.projectSentence.findUnique({
      where: { id: sentenceId },
      select: { 
        order: true, 
        projectId: true, 
        audioId: true,
        project: {
          select: {
            customFileNaming: true
          }
        }
      }
    })

    if (!dbUser || !sentence) return { success: false, error: "User or Sentence not found" }

    // Try to get speakerCode from application
    const application = await prisma.application.findUnique({
      where: {
        projectId_userId: { projectId: sentence.projectId, userId: user.id }
      },
      select: { speakerCode: true }
    })

    const buffer = Buffer.from(await audioFile.arrayBuffer())
    
    // User folder: ID_FirstName_LastName_Age_Gender
    const ageStr = dbUser.age ? dbUser.age.toString() : 'N-A'
    const genderStr = dbUser.gender ? dbUser.gender : 'N-A'
    const folderName = `shehab-tech/recordings/${user.id}_${dbUser.firstName}_${dbUser.lastName}_${ageStr}_${genderStr}`
    
    // Extract correct extension from MIME type to help Cloudinary parse it
    // IMPORTANT: We use 'weba' instead of 'webm' because 'webm' triggers Cloudinary's strict video validation
    // which fails for audio-only WebM files from Android browsers.
    let ext = "weba"
    if (audioFile.type.includes("mp4")) ext = "m4a"
    else if (audioFile.type.includes("wav")) ext = "wav"
    else if (audioFile.type.includes("ogg")) ext = "ogg"
    
    // File name: Use custom naming or default
    let filename = "";
    const paddedOrder = String(sentence.order).padStart(3, '0');
    const sentenceIdString = sentence.audioId ? sentence.audioId : `Sentence_${sentence.order}`;
    
    // Templates that use the download-only tokens ([genderLetter], [wakeWord], [start:N]) are for
    // ZIP/export names only. For those, upload keeps the default storage name as before.
    const downloadOnlyNaming = /\[(genderLetter|wakeWord|start:)/i.test(sentence.project.customFileNaming || "")
    if (sentence.project.customFileNaming && !downloadOnlyNaming) {
      let customName = sentence.project.customFileNaming
        .replace(/\[speakerCode\]/g, application?.speakerCode || "UNKNOWN")
        .replace(/\[audioId\]/g, sentence.audioId || paddedOrder)
        .replace(/\[gender\]/g, dbUser.gender === "MALE" ? "Male" : dbUser.gender === "FEMALE" ? "Female" : "Unknown")
        .replace(/\[age\]/g, ageStr)
        .replace(/\[order\]/g, paddedOrder)
        
      // SAFEGUARD: If the user's custom name does NOT include any unique identifier per sentence
      // (like order or audioId), they will overwrite each other. Force append the order to prevent this.
      if (!sentence.project.customFileNaming.includes('[audioId]') && !sentence.project.customFileNaming.includes('[order]')) {
        customName = `${customName}_${sentenceIdString}`
      }
      
      filename = `${customName}.${ext}`
    } else {
      filename = `${dbUser.firstName}_${dbUser.lastName || ''}_${sentenceIdString}.${ext}`;
    }

    // Check if recording already exists to prevent Cloudinary storage leaks
    const existingRecording = await prisma.voiceRecording.findUnique({
      where: { sentenceId_userId: { sentenceId, userId: user.id } },
      select: { publicId: true, fileUrl: true }
    });

    if (existingRecording && existingRecording.publicId) {
      await deleteFromCloudinary(existingRecording.publicId, existingRecording.fileUrl);
    }

    const { url, publicId } = await uploadAudioToCloudinary(buffer, filename, folderName)

    const transformedUrl = getTransformedCloudinaryUrl(url, audioFormat, sampleRate)

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h expiration placeholder

    // Upsert recording metadata
    await prisma.voiceRecording.upsert({
      where: { sentenceId_userId: { sentenceId, userId: user.id } },
      create: {
        sentenceId,
        userId: user.id,
        fileUrl: transformedUrl,
        publicId,
        expiresAt,
        status: "PENDING",
        fileSize,
        duration,
        audioFormat,
        sampleRate,
        bitDepth,
        channels
      },
      update: {
        fileUrl: transformedUrl,
        publicId,
        expiresAt,
        status: "PENDING",
        fileSize,
        duration,
        audioFormat,
        sampleRate,
        bitDepth,
        channels,
        movedToCloud: false,
        rejectionReason: null
      }
    })

    // Log the file upload action
    await createAuditLog(
      "UPLOAD_RECORDING",
      `Uploaded recording for sentence ${sentenceId}. Format: ${audioFormat}, Sample Rate: ${sampleRate}Hz, Size: ${fileSize} bytes`
    )

    return { success: true, url: transformedUrl }
  } catch (e: any) {
    console.error("Upload recording error:", e)
    return { success: false, error: "Failed to upload recording: " + e.message }
  }
}

// ─── Save a recording that the browser uploaded straight to Cloudinary ────
// The audio itself never passes through this server; this only stores the metadata.
export async function finalizeVoiceRecording(input: {
  sentenceId: string
  publicId: string
  secureUrl: string
  fileSize: number
  duration: number
  audioFormat: string
  sampleRate: number
  bitDepth: number
  channels: string
}) {
  try {
    const apiUser = await getApiUser()
    if (!apiUser) return { success: false, error: "Not logged in" }

    const secureUrl = input.secureUrl || ""
    const publicId = input.publicId || ""
    // The upload must be one this site signed: our own Cloudinary cloud, this user's folder.
    if (!/^https:\/\/res\.cloudinary\.com\//.test(secureUrl) || !publicId.includes(`shehab-tech/recordings/${apiUser.id}_`)) {
      return { success: false, error: "Invalid upload" }
    }

    const existing = await prisma.voiceRecording.findUnique({
      where: { sentenceId_userId: { sentenceId: input.sentenceId, userId: apiUser.id } },
      select: { publicId: true, fileUrl: true },
    })
    if (existing && existing.publicId && existing.publicId !== publicId) {
      await deleteFromCloudinary(existing.publicId, existing.fileUrl)
    }

    const transformedUrl = getTransformedCloudinaryUrl(secureUrl, input.audioFormat, input.sampleRate)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

    await prisma.voiceRecording.upsert({
      where: { sentenceId_userId: { sentenceId: input.sentenceId, userId: apiUser.id } },
      create: {
        sentenceId: input.sentenceId,
        userId: apiUser.id,
        fileUrl: transformedUrl,
        publicId,
        expiresAt,
        status: "PENDING",
        fileSize: input.fileSize,
        duration: input.duration,
        audioFormat: input.audioFormat,
        sampleRate: input.sampleRate,
        bitDepth: input.bitDepth,
        channels: input.channels,
      },
      update: {
        fileUrl: transformedUrl,
        publicId,
        expiresAt,
        status: "PENDING",
        fileSize: input.fileSize,
        duration: input.duration,
        audioFormat: input.audioFormat,
        sampleRate: input.sampleRate,
        bitDepth: input.bitDepth,
        channels: input.channels,
        movedToCloud: false,
        rejectionReason: null,
      },
    })

    await createAuditLog(
      "UPLOAD_RECORDING",
      `Uploaded recording for sentence ${input.sentenceId}. Format: ${input.audioFormat}, Sample Rate: ${input.sampleRate}Hz, Size: ${input.fileSize} bytes`
    )

    return { success: true, url: transformedUrl }
  } catch (e: any) {
    console.error("finalizeVoiceRecording error:", e)
    return { success: false, error: "Failed to save recording: " + e.message }
  }
}

// ─── QC: Review / Approve / Reject Recording (single, no notification) ────
export async function reviewVoiceRecording(
  recordingId: string,
  status: "ACCEPTED" | "REJECTED" | "NEED_RE_RECORD",
  rejectionReason?: string
) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true, firstName: true, lastName: true, canReviewQC: true } })
    const isAllowed = dbUser?.role === "ADMIN" || dbUser?.role === "SUPER_ADMIN" || dbUser?.role === "QC_REVIEWER" || (dbUser?.role === "MODERATOR" && dbUser.canReviewQC)
    if (!isAllowed) {
      return { success: false, error: "Unauthorized" }
    }

    const reviewerName = `${dbUser?.firstName} ${dbUser?.lastName}`

    await prisma.voiceRecording.update({
      where: { id: recordingId },
      data: {
        status,
        rejectionReason: rejectionReason || null,
        reviewedBy: reviewerName
      }
    })

    await createAuditLog(
      `QC_REVIEW_${status}`,
      `QC Reviewer ${reviewerName} reviewed recording ${recordingId} as ${status}. Reason: ${rejectionReason || "N/A"}`
    )

    return { success: true }
  } catch (e: any) {
    console.error("QC Review error:", e)
    return { success: false, error: e.message }
  }
}

// ─── QC: Bulk Save All Decisions + Single Notification ────────────────────
export async function saveBulkReview(
  applicationId: string,
  decisions: { recordingId: string; status: "ACCEPTED" | "NEED_RE_RECORD" | "REJECTED"; reason?: string }[]
) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true, firstName: true, lastName: true, canReviewQC: true }
    })
    const isAllowed = dbUser?.role === "ADMIN" || dbUser?.role === "SUPER_ADMIN" || dbUser?.role === "QC_REVIEWER" || (dbUser?.role === "MODERATOR" && dbUser.canReviewQC)
    if (!isAllowed) {
      return { success: false, error: "Unauthorized" }
    }

    const reviewerName = `${dbUser?.firstName} ${dbUser?.lastName}`

    // Fetch the application to get userId & projectId
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { project: true }
    })
    if (!application) return { success: false, error: "Application not found" }

    // Save all decisions in a single transaction (uses 1 connection)
    await prisma.$transaction(
      decisions.map((d) =>
        prisma.voiceRecording.update({
          where: { id: d.recordingId },
          data: {
            status: d.status,
            rejectionReason: d.reason || null,
            reviewedBy: reviewerName
          }
        })
      )
    )

    const rejectedCount = decisions.filter(d => d.status === "NEED_RE_RECORD" || d.status === "REJECTED").length
    const acceptedCount = decisions.filter(d => d.status === "ACCEPTED").length
    const allAccepted = rejectedCount === 0

    // Update application status
    if (allAccepted) {
      await prisma.application.update({
        where: { id: applicationId },
        data: { status: "FINAL_REVIEW" }
      })
    } else {
      await prisma.application.update({
        where: { id: applicationId },
        data: { status: "WORKING" }
      })
    }

    // Send a single summary notification to the freelancer
    await createNotification(
      application.userId,
      allAccepted ? "🎉 Recordings Under Final Client Review!" : "📋 Review Completed – Action Required",
      allAccepted
        ? `All your recordings for "${application.project.title}" have been accepted by the reviewer and are now under final client review.`
        : `Reviewer completed the review for "${application.project.title}". ${acceptedCount} accepted, ${rejectedCount} require re-recording. Please check your project.`,
      `/member/projects/${application.projectId}`
    )

    await createAuditLog(
      "QC_BULK_REVIEW",
      `${reviewerName} completed bulk review for application ${applicationId}: ${acceptedCount} accepted, ${rejectedCount} rejected.`
    )

    revalidatePath(`/admin/applications/${applicationId}/review`)
    return { success: true, allAccepted }
  } catch (e: any) {
    console.error("Bulk review error:", e)
    return { success: false, error: e.message }
  }
}

// ─── Get all recordings for a user on a project ───────────────────────────
export async function getProjectRecordings(projectId: string) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, sentences: [] }

    const sentences = await prisma.projectSentence.findMany({
      where: { projectId },
      orderBy: { order: "asc" },
      include: {
        recordings: {
          where: { userId: user.id }
        }
      }
    })

    return { success: true, sentences }
  } catch (e) {
    return { success: false, sentences: [] }
  }
}

// ─── Cron: Cleanup expired recordings ─────────────────────────────────────
export async function cleanupExpiredRecordings() {
  try {
    const expired = await prisma.voiceRecording.findMany({
      where: {
        expiresAt: { lt: new Date() },
        movedToCloud: false
      }
    })

    for (const rec of expired) {
      await deleteFromCloudinary(rec.publicId, rec.fileUrl)
      await prisma.voiceRecording.update({
        where: { id: rec.id },
        data: { movedToCloud: true }
      })
    }

    return { success: true, deleted: expired.length }
  } catch (e) {
    console.error("Cleanup error:", e)
    return { success: false }
  }
}

// ─── Freelancer: Submit all recordings for a project ──────────────────────────
export async function submitAllRecordings(projectId: string) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { firstName: true, lastName: true }
    })
    
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { title: true }
    })

    if (!dbUser || !project) return { success: false, error: "User or Project not found" }

    // Update the application status to "UNDER_REVIEW" if it's currently something else
    await prisma.application.updateMany({
      where: { projectId, userId: user.id },
      data: { status: "UNDER_REVIEW" }
    })

    // Fetch admins
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true }
    })

    const notificationsToCreate = admins.map(admin => ({
      userId: admin.id,
      title: `Recordings Submitted for ${project.title}`,
      content: `${dbUser.firstName} ${dbUser.lastName} has completed recording all sentences for this project. You can now download the files.`,
      link: `/admin/projects/edit/${projectId}`
    }))

    if (notificationsToCreate.length > 0) {
      await createManyNotifications(notificationsToCreate)
    }

    return { success: true }
  } catch (e: any) {
    console.error("Submit all recordings error:", e)
    return { success: false, error: e.message }
  }
}

// ─── Freelancer / Admin: Generate ZIP download URL ────────────────────────
export async function generateProjectZipUrl(projectId: string, targetUserId?: string) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const uid = targetUserId || user.id
    // Return the download API route URL which handles ZIP generation via JSZip
    const url = `/api/recordings/download?projectId=${projectId}&userId=${uid}`
    return { success: true, url }
  } catch (e: any) {
    console.error("ZIP Generation error:", e)
    return { success: false, error: e.message }
  }
}


// ─── Admin: Approve or Reject ALL Recordings ───────────────────────────────
export async function reviewAllRecordings(applicationId: string, action: "APPROVE_ALL" | "REJECT_ALL", reason?: string) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } })
    if (dbUser?.role !== "ADMIN" && dbUser?.role !== "SUPER_ADMIN") return { success: false, error: "Unauthorized" }

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { project: true }
    })
    
    if (!application) return { success: false, error: "Application not found" }

    // Find all recordings by this user for this project
    const recordings = await prisma.voiceRecording.findMany({
      where: {
        userId: application.userId,
        sentence: { projectId: application.projectId }
      }
    })

    if (recordings.length === 0) return { success: false, error: "No recordings found" }

    if (action === "APPROVE_ALL") {
      await prisma.voiceRecording.updateMany({
        where: { id: { in: recordings.map(r => r.id) } },
        data: { status: "ACCEPTED", reviewedBy: user.id }
      })
      await prisma.application.update({
        where: { id: applicationId },
        data: { status: "APPROVED" }
      })
      
      await createNotification(
        application.userId,
        "Project Approved! 🎉",
        `Your recordings for ${application.project.title} have been fully approved.`,
        `/member/projects/${application.projectId}`
      )
    } else {
      await prisma.voiceRecording.updateMany({
        where: { id: { in: recordings.map(r => r.id) } },
        data: { status: "NEED_RE_RECORD", rejectionReason: reason || "Entire batch rejected.", reviewedBy: user.id }
      })
      await prisma.application.update({
        where: { id: applicationId },
        data: { status: "WORKING" } // Set to WORKING to let the freelancer re-record
      })
      
      await createNotification(
        application.userId,
        "Recordings Rejected",
        `All recordings for ${application.project.title} need to be re-recorded. Reason: ${reason || "Quality issues."}`,
        `/member/projects/${application.projectId}/record`
      )
    }

    revalidatePath(`/admin/applications/[id]/review`, "page")
    return { success: true }
  } catch (e: any) {
    console.error("Review all error:", e)
    return { success: false, error: e.message }
  }
}

// ─── Set Accepted Sentences Count & Update Status ───────────────────────────
export async function setAcceptedSentencesCount(
  applicationId: string,
  acceptedCount: number,
  targetStatus: "FINAL_REVIEW" | "APPROVED" = "FINAL_REVIEW"
) {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Not logged in" }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true, firstName: true, lastName: true, canReviewQC: true }
    })
    const isAllowed = dbUser?.role === "ADMIN" || dbUser?.role === "SUPER_ADMIN" || dbUser?.role === "QC_REVIEWER" || (dbUser?.role === "MODERATOR" && dbUser.canReviewQC)
    if (!isAllowed) {
      return { success: false, error: "Unauthorized" }
    }

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { project: true }
    })
    if (!application) return { success: false, error: "Application not found" }

    const recordings = await prisma.voiceRecording.findMany({
      where: {
        userId: application.userId,
        sentence: { projectId: application.projectId }
      },
      orderBy: [
        { sentence: { order: "asc" } },
        { createdAt: "asc" }
      ]
    })

    if (recordings.length === 0) return { success: false, error: "No recordings found for this user." }

    const countToAccept = Math.max(0, Math.min(recordings.length, acceptedCount))
    const toAcceptIds = recordings.slice(0, countToAccept).map(r => r.id)
    const toRejectIds = recordings.slice(countToAccept).map(r => r.id)

    const reviewerName = `${dbUser?.firstName || 'Admin'} ${dbUser?.lastName || ''}`.trim()

    await prisma.$transaction(async (tx) => {
      if (toAcceptIds.length > 0) {
        await tx.voiceRecording.updateMany({
          where: { id: { in: toAcceptIds } },
          data: {
            status: "ACCEPTED",
            reviewedBy: reviewerName,
            rejectionReason: null
          }
        })
      }

      if (toRejectIds.length > 0) {
        await tx.voiceRecording.updateMany({
          where: { id: { in: toRejectIds } },
          data: {
            status: "REJECTED",
            reviewedBy: reviewerName,
            rejectionReason: "Exceeded accepted sentences count."
          }
        })
      }

      await tx.application.update({
        where: { id: applicationId },
        data: { status: targetStatus }
      })
    })

    await createNotification(
      application.userId,
      targetStatus === "APPROVED" ? "🎉 Application Approved!" : "📋 Sentences Accepted & Under Final Review",
      `${countToAccept} recordings for "${application.project.title}" have been approved. Status: ${targetStatus}.`,
      `/member/projects/${application.projectId}`
    )

    await createAuditLog(
      "SET_ACCEPTED_SENTENCES",
      `${reviewerName} accepted ${countToAccept}/${recordings.length} sentences for application ${applicationId}, status set to ${targetStatus}.`
    )

    revalidatePath("/admin/applications")
    revalidatePath(`/admin/applications/${applicationId}/review`)
    revalidatePath(`/member`)
    revalidatePath(`/member/projects/${application.projectId}`)

    return { success: true, acceptedCount: countToAccept }
  } catch (e: any) {
    console.error("setAcceptedSentencesCount error:", e)
    return { success: false, error: e.message }
  }
}


// ─── Admin: file names per person (for the Excel report) ──────────────────
// Returns, for each application, the folder name and the audio file names the
// ZIP download will contain (same naming rules as /api/recordings/download).
export async function getApplicationFileNames(applicationIds: string[]) {
  try {
    const caller = await getApiUser()
    if (!caller || !["ADMIN", "SUPER_ADMIN", "MODERATOR", "QC_REVIEWER"].includes(caller.role)) {
      return { success: false as const, error: "Not allowed", rows: [] as any[] }
    }
    const apps = await prisma.application.findMany({
      where: { id: { in: applicationIds.slice(0, 500) } },
      select: {
        id: true, projectId: true, userId: true, speakerCode: true,
        user: { select: { firstName: true, lastName: true, age: true, gender: true } },
        project: { select: { customFileNaming: true, zipNamingRule: true, namingRule: true, audioFormat: true } }
      }
    })
    if (apps.length === 0) return { success: true as const, rows: [] as any[] }

    // One query for every recording of these people in these projects, instead of
    // one query per application (that loop made the Excel export take minutes).
    const userIds = Array.from(new Set(apps.map(a => a.userId)))
    const projectIds = Array.from(new Set(apps.map(a => a.projectId)))
    const recs = await prisma.voiceRecording.findMany({
      where: { userId: { in: userIds }, sentence: { projectId: { in: projectIds } } },
      select: {
        userId: true,
        status: true,
        sentence: { select: { order: true, audioId: true, text: true, projectId: true } }
      },
    })
    const byPerson = new Map<string, typeof recs>()
    for (const r of recs) {
      const key = `${r.userId}_${r.sentence.projectId}`
      const list = byPerson.get(key)
      if (list) list.push(r)
      else byPerson.set(key, [r])
    }

    const rows: { applicationId: string; speakerCode: string; folder: string; files: { name: string; order: number; status: string }[] }[] = []
    for (const app of apps) {
      const list = (byPerson.get(`${app.userId}_${app.projectId}`) || []).slice()
      list.sort((a, b) => a.sentence.order - b.sentence.order)
      const built = buildPersonNames(
        app.project,
        { speakerCode: app.speakerCode, firstName: app.user.firstName, lastName: app.user.lastName, gender: app.user.gender, age: app.user.age },
        list.map(r => r.sentence)
      )
      const code = app.speakerCode && app.speakerCode !== "G_PENDING" ? app.speakerCode : ""
      const files = list.map((r, i) => ({ name: built.files[i], order: r.sentence.order, status: String(r.status) }))
      rows.push({ applicationId: app.id, speakerCode: code, folder: built.folder, files })
    }
    return { success: true as const, rows }
  } catch (e: any) {
    console.error("getApplicationFileNames error:", e)
    return { success: false as const, error: "Failed", rows: [] as any[] }
  }
}
