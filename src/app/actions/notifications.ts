"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

export async function markAllNotificationsRead(formData: FormData) {
  const userId = formData.get("userId") as string
  if (!userId) return

  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true }
  })

  revalidatePath("/member/notifications")
}

export async function markSingleNotificationRead(notifId: string) {
  try {
    const cookieStore = await cookies()
    const userId = cookieStore.get("userId")?.value
    if (!userId) return { success: false }

    await prisma.notification.updateMany({
      where: { id: notifId, userId },
      data: { isRead: true }
    })

    revalidatePath("/member")
    revalidatePath("/member/notifications")
    return { success: true }
  } catch {
    return { success: false }
  }
}

export async function deleteNotification(notifId: string) {
  try {
    const cookieStore = await cookies()
    const userId = cookieStore.get("userId")?.value
    if (!userId) return { success: false }

    await prisma.notification.deleteMany({
      where: { id: notifId, userId }
    })

    revalidatePath("/member")
    revalidatePath("/member/notifications")
    return { success: true }
  } catch {
    return { success: false }
  }
}

import { after } from "next/server"
import { sendPushNotification } from "@/app/actions/push"

// Sends the push after the response goes out. Awaiting it would slow every request
// down; firing it without awaiting lets the serverless function be frozen before the
// push leaves the server, which drops notifications without any error.
function pushInBackground(userId: string, title: string, content: string, link?: string) {
  const send = () =>
    sendPushNotification(userId, title, content, link).catch(err => {
      console.error("Push notification failed silently:", err)
    })
  try {
    after(send)
  } catch {
    void send()
  }
}

export async function createNotification(userId: string, title: string, content: string, link?: string) {
  try {
    await prisma.notification.create({
      data: { userId, title, content, link: link || null }
    })
    
    pushInBackground(userId, title, content, link)
  } catch (e) {
    console.error("Failed to create notification:", e)
  }
}

export async function createManyNotifications(
  notifications: { userId: string, title: string, content: string, link?: string }[]
) {
  try {
    await prisma.notification.createMany({
      data: notifications.map(n => ({
        userId: n.userId,
        title: n.title,
        content: n.content,
        link: n.link || null
      }))
    })

    // Send the pushes after the response; the rows are already saved.
    notifications.forEach(n => pushInBackground(n.userId, n.title, n.content, n.link))
  } catch (e) {
    console.error("Failed to create many notifications:", e)
  }
}
