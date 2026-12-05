import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { buildConsentUrl, isDriveConfigured, missingDriveConfig, randomState } from "@/lib/drive"
import { requireDriveAdmin } from "@/lib/drive-auth"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const STATE_COOKIE = "drive_oauth_state"

// Starts the one-time Google consent. Admin only.
export async function GET() {
  const auth = await requireDriveAdmin()
  if ("response" in auth) return auth.response

  if (!isDriveConfigured()) {
    return NextResponse.json(
      { error: "Drive export is not configured yet. Missing: " + missingDriveConfig().join(", ") + "." },
      { status: 503 }
    )
  }

  const state = randomState()
  const cookieStore = await cookies()
  cookieStore.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  })

  return NextResponse.redirect(buildConsentUrl(state))
}
