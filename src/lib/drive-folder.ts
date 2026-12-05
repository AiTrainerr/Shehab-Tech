// Per-project Google Drive folder, stored in SystemSetting as one JSON map of
// projectId -> folder. A map keeps this off the Project table, which has no migration
// history to lean on.
//
// Accepted input: a full folder URL (with or without the /u/0/ form and any ?usp=...
// tail) or a bare folder id. Anything else is rejected with a message that says what is
// accepted, because a file link or a shared-drive link would silently upload nowhere.

import { prisma } from "@/lib/prisma"

export const DRIVE_FOLDER_SETTING_KEY = "PROJECT_DRIVE_FOLDERS"

export type DriveFolderEntry = {
  id: string
  url: string
  original: string
  updatedAt: string
}

const ID_PATTERN = /^[A-Za-z0-9_-]{10,200}$/
const URL_PATTERN =
  /^https?:\/\/(?:www\.)?drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{10,200})(?:[/?#].*)?$/

export function parseDriveFolder(input: string): { ok: true; id: string; url: string } | { ok: false; error: string } {
  const raw = (input || "").trim()
  if (!raw) return { ok: false, error: "Paste the Drive folder link or its id." }

  const urlMatch = raw.match(URL_PATTERN)
  if (urlMatch?.[1]) {
    const id = urlMatch[1]
    return { ok: true, id, url: `https://drive.google.com/drive/folders/${id}` }
  }

  if (ID_PATTERN.test(raw)) {
    return { ok: true, id: raw, url: `https://drive.google.com/drive/folders/${raw}` }
  }

  if (/^https?:\/\//i.test(raw)) {
    return {
      ok: false,
      error:
        "That link is not a Drive folder. Open the folder in Google Drive and copy the address from the browser bar, or paste just the folder id.",
    }
  }

  return {
    ok: false,
    error: "That does not look like a Drive folder link or id. Paste https://drive.google.com/drive/folders/<id> or the id on its own.",
  }
}

export async function readDriveFolderMap(): Promise<Record<string, DriveFolderEntry>> {
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key: DRIVE_FOLDER_SETTING_KEY } })
    if (!row?.value) return {}
    const parsed = JSON.parse(row.value)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    return parsed as Record<string, DriveFolderEntry>
  } catch (e) {
    console.error("Could not read the project Drive folder map:", e)
    return {}
  }
}

export async function getProjectDriveFolder(projectId: string): Promise<DriveFolderEntry | null> {
  const map = await readDriveFolderMap()
  return map[projectId] || null
}

// Read-modify-write of one JSON value. The row is locked for the duration so two admins
// saving two different projects at the same time cannot drop each other's change.
export async function setProjectDriveFolderEntry(
  projectId: string,
  entry: DriveFolderEntry | null
): Promise<void> {
  const run = () =>
    prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ value: string }[]>`
        SELECT value FROM "SystemSetting" WHERE key = ${DRIVE_FOLDER_SETTING_KEY} FOR UPDATE
      `
      let map: Record<string, DriveFolderEntry> = {}
      const current = rows[0]?.value
      if (current) {
        try {
          const parsed = JSON.parse(current)
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            map = parsed as Record<string, DriveFolderEntry>
          }
        } catch {
          console.error("Existing project Drive folder setting was not valid JSON; replacing it")
        }
      }

      if (entry) map[projectId] = entry
      else delete map[projectId]

      const value = JSON.stringify(map)
      await tx.systemSetting.upsert({
        where: { key: DRIVE_FOLDER_SETTING_KEY },
        update: { value },
        create: { key: DRIVE_FOLDER_SETTING_KEY, value },
      })
    })

  try {
    await run()
  } catch (e) {
    // Two first-time writers can race on the insert; one retry settles it.
    console.warn("Retrying the project Drive folder write:", (e as any)?.message || e)
    await run()
  }
}
