"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import {
  getProjectDriveFolder,
  parseDriveFolder,
  setProjectDriveFolderEntry,
  type DriveFolderEntry,
} from "@/lib/drive-folder"

// The admin-editable "Drive folder" for one project. Stored in SystemSetting, so no
// schema change is needed for it.

async function requireAdmin(): Promise<boolean> {
  const cookieStore = await cookies()
  const userId = cookieStore.get("userId")?.value
  if (!userId) return false
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } })
  return !!user && ["ADMIN", "SUPER_ADMIN"].includes(user.role)
}

export async function loadProjectDriveFolder(
  projectId: string
): Promise<{ success: boolean; entry?: DriveFolderEntry | null; error?: string }> {
  if (!(await requireAdmin())) return { success: false, error: "Not allowed" }
  try {
    return { success: true, entry: await getProjectDriveFolder(projectId) }
  } catch (e: any) {
    console.error("loadProjectDriveFolder failed:", e?.message || e)
    return { success: false, error: "Could not load the Drive folder for this project." }
  }
}

export async function saveProjectDriveFolder(
  projectId: string,
  input: string
): Promise<{ success: boolean; entry?: DriveFolderEntry; error?: string }> {
  if (!(await requireAdmin())) return { success: false, error: "Not allowed" }

  const parsed = parseDriveFolder(input)
  if (!parsed.ok) return { success: false, error: parsed.error }

  const entry: DriveFolderEntry = {
    id: parsed.id,
    url: parsed.url,
    original: input.trim(),
    updatedAt: new Date().toISOString(),
  }

  try {
    await setProjectDriveFolderEntry(projectId, entry)
    revalidatePath(`/admin/projects/edit/${projectId}`)
    return { success: true, entry }
  } catch (e: any) {
    console.error("saveProjectDriveFolder failed:", e?.message || e)
    return { success: false, error: "Could not save the Drive folder. Please try again." }
  }
}

export async function clearProjectDriveFolder(projectId: string): Promise<{ success: boolean; error?: string }> {
  if (!(await requireAdmin())) return { success: false, error: "Not allowed" }
  try {
    await setProjectDriveFolderEntry(projectId, null)
    revalidatePath(`/admin/projects/edit/${projectId}`)
    return { success: true }
  } catch (e: any) {
    console.error("clearProjectDriveFolder failed:", e?.message || e)
    return { success: false, error: "Could not remove the Drive folder. Please try again." }
  }
}
