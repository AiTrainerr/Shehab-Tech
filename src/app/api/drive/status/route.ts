import { NextResponse } from "next/server"
import {
  DriveNotConnectedError,
  fetchConnectedEmail,
  getDriveConnection,
  isDriveConfigured,
  missingDriveConfig,
} from "@/lib/drive"
import { requireDriveAdmin } from "@/lib/drive-auth"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// Connection state for the admin panel. Verifies the stored token still works.
export async function GET() {
  const auth = await requireDriveAdmin()
  if ("response" in auth) return auth.response

  const configured = isDriveConfigured()
  const connection = await getDriveConnection()
  let valid = connection.connected
  let email = connection.email

  if (connection.connected && configured) {
    try {
      email = (await fetchConnectedEmail()) || email
    } catch (e) {
      if (e instanceof DriveNotConnectedError) valid = false
    }
  }

  return NextResponse.json({
    configured,
    missing: configured ? [] : missingDriveConfig(),
    connected: valid,
    email,
    connectedAt: connection.connectedAt,
    parentFolderId: (process.env.DRIVE_PARENT_FOLDER_ID || "").trim(),
  })
}
