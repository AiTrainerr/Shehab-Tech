import { NextResponse } from "next/server"
import { createHash } from "crypto"
import { getApiUser } from "@/lib/api-auth"

export async function POST(req: Request) {
  const apiUser = await getApiUser()
  if (!apiUser || !apiUser.isStaff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const timestamp = Math.round(new Date().getTime() / 1000)
    const folder = "shehab-tech/transcription"
    const apiSecret = process.env.CLOUDINARY_TRANSCRIPTION_API_SECRET!

    // Build signature manually (matches Cloudinary's signing algorithm)
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`
    const signature = createHash("sha256").update(paramsToSign).digest("hex")

    return NextResponse.json({
      timestamp,
      signature,
      folder,
      apiKey: process.env.CLOUDINARY_TRANSCRIPTION_API_KEY,
      cloudName: process.env.CLOUDINARY_TRANSCRIPTION_CLOUD_NAME,
    })
  } catch (error: any) {
    console.error("Cloudinary sign error:", error)
    return NextResponse.json({ error: "Failed to sign request" }, { status: 500 })
  }
}
