import { prisma } from "@/lib/prisma"
import { getApiUser } from "@/lib/api-auth"
import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  // Always use the signed-in user, never an id from the request body
  const apiUser = await getApiUser()
  if (!apiUser) return NextResponse.json({ success: false }, { status: 401 })
  const userId = apiUser.id

  try {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true }
    })
    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ success: false }, { status: 500 })
  }
}
