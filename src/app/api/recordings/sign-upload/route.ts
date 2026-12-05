import { NextResponse } from "next/server"
import { createHash } from "crypto"
import { prisma } from "@/lib/prisma"
import { getApiUser } from "@/lib/api-auth"
import { getCloudinaryAccountsFromDB, getOrderedValidAccounts } from "@/lib/cloudinary"
import { buildUploadTarget, extForMimeType } from "@/lib/upload-target"

// Returns a short-lived signed upload for one recording, so the browser sends the audio
// straight to Cloudinary instead of pushing it through this server.
export async function POST(req: Request) {
  const apiUser = await getApiUser()
  if (!apiUser) return NextResponse.json({ error: "Not logged in" }, { status: 401 })

  let body: { sentenceId?: string; mimeType?: string; ext?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 })
  }
  const sentenceId = body.sentenceId
  if (!sentenceId) return NextResponse.json({ error: "Missing sentenceId" }, { status: 400 })

  try {
    const [dbUser, sentence] = await Promise.all([
      prisma.user.findUnique({
        where: { id: apiUser.id },
        select: { id: true, firstName: true, lastName: true, age: true, gender: true },
      }),
      prisma.projectSentence.findUnique({
        where: { id: sentenceId },
        select: { order: true, audioId: true, projectId: true, project: { select: { customFileNaming: true } } },
      }),
    ])
    if (!dbUser || !sentence) return NextResponse.json({ error: "User or sentence not found" }, { status: 404 })

    const application = await prisma.application.findUnique({
      where: { projectId_userId: { projectId: sentence.projectId, userId: apiUser.id } },
      select: { speakerCode: true },
    })

    const ext = body.ext || extForMimeType(body.mimeType || "")
    const target = buildUploadTarget({ user: dbUser, sentence, speakerCode: application?.speakerCode ?? null, ext })

    let account = null
    try {
      const ordered = await getOrderedValidAccounts()
      account = ordered[0] || null
    } catch {
      account = null
    }
    if (!account) {
      const all = await getCloudinaryAccountsFromDB()
      account = all[0] || null
    }
    if (!account) return NextResponse.json({ error: "No Cloudinary account configured" }, { status: 500 })

    const timestamp = Math.round(Date.now() / 1000)
    const paramsToSign = `public_id=${target.publicId}&timestamp=${timestamp}${account.apiSecret}`
    const signature = createHash("sha256").update(paramsToSign).digest("hex")

    return NextResponse.json({
      cloudName: account.cloudName,
      apiKey: account.apiKey,
      timestamp,
      signature,
      publicId: target.publicId,
      filename: target.filename,
      folder: target.folderName,
    })
  } catch (e: any) {
    console.error("sign-upload error:", e)
    return NextResponse.json({ error: "Failed to sign upload" }, { status: 500 })
  }
}
