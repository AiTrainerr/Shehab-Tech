import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"

// Only admins may connect Drive or start an export.
export async function requireDriveAdmin(): Promise<{ id: string } | { response: NextResponse }> {
  const cookieStore = await cookies()
  const userId = cookieStore.get("userId")?.value
  if (!userId) return { response: NextResponse.json({ error: "Not logged in" }, { status: 401 }) }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, canReviewQC: true },
  })
  if (!user) return { response: NextResponse.json({ error: "User not found" }, { status: 404 }) }

  const allowed =
    user.role === "ADMIN" ||
    user.role === "SUPER_ADMIN" ||
    user.role === "QC_REVIEWER" ||
    (user.role === "MODERATOR" && user.canReviewQC)
  if (!allowed) {
    return { response: NextResponse.json({ error: "Access denied. Only admins can use the Drive export." }, { status: 403 }) }
  }
  return { id: userId }
}
