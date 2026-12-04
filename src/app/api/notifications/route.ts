import { prisma } from "@/lib/prisma"
import { getApiUser } from "@/lib/api-auth"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  // Always use the signed-in user, never an id from the URL
  const apiUser = await getApiUser()
  if (!apiUser) return NextResponse.json([], { status: 401 })
  const userId = apiUser.id

  try {
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20
    })
    return NextResponse.json(notifications)
  } catch (e) {
    return NextResponse.json([], { status: 500 })
  }
}
