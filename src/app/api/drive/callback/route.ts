import { NextRequest, NextResponse } from "next/server"
import { cookies } from "next/headers"
import {
  driveErrorResponse,
  exchangeCodeForTokens,
  fetchConnectedEmail,
  isDriveConfigured,
  missingDriveConfig,
  saveDriveConnection,
} from "@/lib/drive"
import { requireDriveAdmin } from "@/lib/drive-auth"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const STATE_COOKIE = "drive_oauth_state"

// Google sends the admin back here after consent.
export async function GET(request: NextRequest) {
  const auth = await requireDriveAdmin()
  if ("response" in auth) return auth.response

  const url = new URL(request.url)
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/admin/storage?drive=error&reason=${encodeURIComponent(reason)}`, url.origin))

  if (!isDriveConfigured()) {
    return fail("Drive export is not configured yet. Missing: " + missingDriveConfig().join(", "))
  }

  const error = url.searchParams.get("error")
  if (error) return fail(error === "access_denied" ? "You cancelled the Google permission screen." : error)

  const code = url.searchParams.get("code")
  const state = url.searchParams.get("state")
  const cookieStore = await cookies()
  const expectedState = cookieStore.get(STATE_COOKIE)?.value
  cookieStore.delete(STATE_COOKIE)

  if (!code) return fail("Google did not return an authorization code.")
  if (!state || !expectedState || state !== expectedState) {
    return fail("The connection request expired or was tampered with. Please click Connect Drive again.")
  }

  try {
    const tokens = await exchangeCodeForTokens(code)
    const email = await fetchConnectedEmail(tokens.accessToken)
    await saveDriveConnection({ refreshToken: tokens.refreshToken, email, scope: tokens.scope })
    return NextResponse.redirect(new URL("/admin/storage?drive=connected", url.origin))
  } catch (e: any) {
    const info = driveErrorResponse(e)
    return fail(info.message)
  }
}
