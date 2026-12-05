// Google Drive export helpers.
//
// The app acts as the signed-in admin's own Google account: an OAuth refresh token is
// obtained once through /api/drive/connect, stored encrypted in the database, and used
// server-side to mint access tokens. No service account is involved (a service account
// has no Drive storage quota of its own and cannot upload into a personal My Drive).
//
// Environment:
//   GOOGLE_CLIENT_ID        OAuth client id (Google Cloud -> Credentials)
//   GOOGLE_CLIENT_SECRET    OAuth client secret
//   GOOGLE_REDIRECT_URI     e.g. https://www.shehab-tech.com/api/drive/callback
//   DRIVE_PARENT_FOLDER_ID  the Drive folder every export lands in
//   DRIVE_TOKEN_SECRET      optional; used to encrypt the stored refresh token.
//                           Falls back to GOOGLE_CLIENT_SECRET when unset.

import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "crypto"
import { prisma } from "@/lib/prisma"

const SCOPE = "https://www.googleapis.com/auth/drive"
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
const TOKEN_URL = "https://oauth2.googleapis.com/token"
const API = "https://www.googleapis.com/drive/v3"
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3"
const FOLDER_MIME = "application/vnd.google-apps.folder"
const SETTING_KEY = "GOOGLE_DRIVE_OAUTH"

export class DriveNotConfiguredError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "DriveNotConfiguredError"
  }
}

export class DriveNotConnectedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "DriveNotConnectedError"
  }
}

export class DriveApiError extends Error {
  status: number
  reason?: string
  constructor(message: string, status = 500, reason?: string) {
    super(message)
    this.name = "DriveApiError"
    this.status = status
    this.reason = reason
  }
}

type DriveEnv = { clientId: string; clientSecret: string; redirectUri: string; parentFolderId: string }

function readEnv(): Partial<DriveEnv> {
  return {
    clientId: (process.env.GOOGLE_CLIENT_ID || "").trim(),
    clientSecret: (process.env.GOOGLE_CLIENT_SECRET || "").trim(),
    redirectUri: (process.env.GOOGLE_REDIRECT_URI || "").trim(),
    parentFolderId: (process.env.DRIVE_PARENT_FOLDER_ID || "").trim(),
  }
}

export function missingDriveConfig(): string[] {
  const env = readEnv()
  const missing: string[] = []
  if (!env.clientId) missing.push("GOOGLE_CLIENT_ID")
  if (!env.clientSecret) missing.push("GOOGLE_CLIENT_SECRET")
  if (!env.redirectUri) missing.push("GOOGLE_REDIRECT_URI")
  if (!env.parentFolderId) missing.push("DRIVE_PARENT_FOLDER_ID")
  return missing
}

export function isDriveConfigured(): boolean {
  return missingDriveConfig().length === 0
}

function driveEnv(): DriveEnv {
  const missing = missingDriveConfig()
  if (missing.length) {
    throw new DriveNotConfiguredError(
      "Drive export is not configured yet. Missing: " + missing.join(", ") + ". Add these in Vercel, then redeploy."
    )
  }
  return readEnv() as DriveEnv
}

export function driveParentFolderId(): string {
  return driveEnv().parentFolderId
}

// ---------------------------------------------------------------- token storage

function encryptionKey(): Buffer {
  const secret = (process.env.DRIVE_TOKEN_SECRET || process.env.GOOGLE_CLIENT_SECRET || "").trim()
  if (!secret) {
    throw new DriveNotConfiguredError(
      "Cannot store the Drive connection: set DRIVE_TOKEN_SECRET (or GOOGLE_CLIENT_SECRET) so the refresh token can be encrypted."
    )
  }
  return scryptSync(secret, "shehab-tech-drive-token", 32)
}

function encrypt(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv)
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`
}

function decrypt(payload: string): string {
  const parts = payload.split(":")
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Unexpected stored token format")
  const ivB64 = parts[1] as string
  const tagB64 = parts[2] as string
  const dataB64 = parts[3] as string
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivB64, "base64"))
  decipher.setAuthTag(Buffer.from(tagB64, "base64"))
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8")
}

export type DriveConnection = {
  connected: boolean
  email?: string
  connectedAt?: string
  scope?: string
}

type StoredConnection = { refreshToken: string; email?: string; connectedAt: string; scope?: string }

async function readStoredConnection(): Promise<StoredConnection | null> {
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key: SETTING_KEY } })
    if (!row?.value) return null
    const parsed = JSON.parse(row.value) as { token?: string; email?: string; connectedAt?: string; scope?: string }
    if (!parsed?.token) return null
    return {
      refreshToken: decrypt(parsed.token),
      email: parsed.email,
      connectedAt: parsed.connectedAt || new Date().toISOString(),
      scope: parsed.scope,
    }
  } catch (e) {
    console.error("Could not read the stored Drive connection:", e)
    return null
  }
}

export async function getDriveConnection(): Promise<DriveConnection> {
  const stored = await readStoredConnection()
  if (!stored) return { connected: false }
  return { connected: true, email: stored.email, connectedAt: stored.connectedAt, scope: stored.scope }
}

export async function isDriveConnected(): Promise<boolean> {
  return (await readStoredConnection()) !== null
}

export async function saveDriveConnection(input: { refreshToken: string; email?: string; scope?: string }) {
  const value = JSON.stringify({
    token: encrypt(input.refreshToken),
    email: input.email,
    scope: input.scope,
    connectedAt: new Date().toISOString(),
  })
  await prisma.systemSetting.upsert({
    where: { key: SETTING_KEY },
    create: { key: SETTING_KEY, value },
    update: { value },
  })
  cachedToken = null
}

export async function clearDriveConnection() {
  await prisma.systemSetting.deleteMany({ where: { key: SETTING_KEY } })
  cachedToken = null
}

// ---------------------------------------------------------------- OAuth flow

export function buildConsentUrl(state: string): string {
  const env = driveEnv()
  const params = new URLSearchParams({
    client_id: env.clientId,
    redirect_uri: env.redirectUri,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  })
  return `${AUTH_URL}?${params.toString()}`
}

export async function exchangeCodeForTokens(code: string): Promise<{ refreshToken: string; accessToken: string; scope?: string }> {
  const env = driveEnv()
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.clientId,
      client_secret: env.clientSecret,
      redirect_uri: env.redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.refresh_token) {
    throw new DriveApiError(
      `Google did not return a refresh token (${res.status}). ${data.error_description || data.error || ""}`.trim() +
        " If this keeps happening, remove the app's access at myaccount.google.com/permissions and connect again.",
      502,
      "oauth"
    )
  }
  return { refreshToken: data.refresh_token as string, accessToken: data.access_token as string, scope: data.scope }
}

let cachedToken: { token: string; expiresAt: number } | null = null

async function refreshAccessToken(): Promise<string> {
  const env = driveEnv()
  const stored = await readStoredConnection()
  if (!stored) {
    throw new DriveNotConnectedError(
      "Google Drive is not connected yet. Open Admin -> Storage and click Connect Drive once."
    )
  }
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.clientId,
      client_secret: env.clientSecret,
      refresh_token: stored.refreshToken,
    }),
    cache: "no-store",
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.access_token) {
    if (data?.error === "invalid_grant") {
      throw new DriveNotConnectedError(
        "The saved Google Drive connection is no longer valid (it was revoked or expired). Open Admin -> Storage and click Reconnect Drive."
      )
    }
    throw new DriveApiError(
      `Google refused the Drive sign-in (${res.status}). ${data.error_description || data.error || ""}`.trim(),
      502,
      "token"
    )
  }
  return data.access_token as string
}

export async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token
  const token = await refreshAccessToken()
  cachedToken = { token, expiresAt: Date.now() + 50 * 60 * 1000 }
  return token
}

// Which Google account is connected (shown in the admin panel).
export async function fetchConnectedEmail(accessToken?: string): Promise<string | undefined> {
  try {
    const token = accessToken || (await getAccessToken())
    const res = await fetch(`${API}/about?fields=user(emailAddress,displayName)&supportsAllDrives=true`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
    if (!res.ok) return undefined
    const data = await res.json().catch(() => ({}))
    return data?.user?.emailAddress as string | undefined
  } catch {
    return undefined
  }
}

// ---------------------------------------------------------------- files

// The old Cloudinary cloud is disabled outright: those files can never be fetched, so
// they are reported instead of uploaded.
const DEAD_CLOUD = /res\.cloudinary\.com\/diajzedxs\//i
export function isDeadCloudinaryUrl(url: string | null | undefined): boolean {
  return !!url && DEAD_CLOUD.test(url)
}

async function driveError(res: Response, context: string): Promise<DriveApiError> {
  const text = await res.text().catch(() => "")
  let reason: string | undefined
  let message = ""
  try {
    const parsed = JSON.parse(text)
    reason = parsed?.error?.errors?.[0]?.reason
    message = parsed?.error?.message || ""
  } catch {
    message = text.slice(0, 300)
  }
  if (reason === "storageQuotaExceeded" || /storage quota/i.test(message)) {
    return new DriveApiError(
      "Google refused the upload: the connected Google account has no free storage left.",
      507,
      reason
    )
  }
  if (res.status === 404) {
    return new DriveApiError(`${context}: not found in Drive. Check DRIVE_PARENT_FOLDER_ID.`, 404, reason)
  }
  if (res.status === 401 || res.status === 403) {
    return new DriveApiError(
      `${context}: Google denied the request (${res.status}${reason ? `, ${reason}` : ""}). ${message}`.trim(),
      502,
      reason
    )
  }
  return new DriveApiError(`${context}: ${res.status} ${message}`.trim(), 502, reason)
}

async function authed(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken()
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${token}`)
  return fetch(path.startsWith("http") ? path : `${API}${path}`, { ...init, headers, cache: "no-store" })
}

const escapeQueryValue = (value: string) => value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")

export async function ensureFolder(name: string, parentId: string): Promise<{ id: string; created: boolean }> {
  const q = `name = '${escapeQueryValue(name)}' and mimeType = '${FOLDER_MIME}' and '${parentId}' in parents and trashed = false`
  const listRes = await authed(`/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=10&supportsAllDrives=true`)
  if (!listRes.ok) throw await driveError(listRes, "Looking up the speaker folder")
  const list = await listRes.json().catch(() => ({ files: [] }))
  const existing = Array.isArray(list.files) ? list.files[0] : null
  if (existing?.id) return { id: existing.id as string, created: false }

  const createRes = await authed(`/files?fields=id&supportsAllDrives=true`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }),
  })
  if (!createRes.ok) throw await driveError(createRes, "Creating the speaker folder")
  const created = await createRes.json().catch(() => ({}))
  if (!created.id) throw new DriveApiError("Drive did not return an id for the new folder.", 502)
  return { id: created.id as string, created: true }
}

export async function listFolderFiles(folderId: string): Promise<Map<string, { id: string; size: number }>> {
  const out = new Map<string, { id: string; size: number }>()
  let pageToken: string | undefined
  for (let page = 0; page < 20; page++) {
    const q = `'${folderId}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`
    const params = new URLSearchParams({
      q,
      fields: "nextPageToken,files(id,name,size)",
      pageSize: "1000",
      supportsAllDrives: "true",
    })
    if (pageToken) params.set("pageToken", pageToken)
    const res = await authed(`/files?${params.toString()}`)
    if (!res.ok) throw await driveError(res, "Listing the files already in the speaker folder")
    const data = await res.json().catch(() => ({}))
    for (const f of data.files || []) {
      if (f?.name) out.set(String(f.name), { id: String(f.id), size: Number(f.size || 0) })
    }
    if (!data.nextPageToken) break
    pageToken = data.nextPageToken
  }
  return out
}

// The client sends back the folder id the plan created; make sure it really lives under
// the configured parent before anything is written there.
export async function assertFolderUnderParent(folderId: string, parentId: string): Promise<void> {
  const res = await authed(`/files/${encodeURIComponent(folderId)}?fields=id,name,parents&supportsAllDrives=true`)
  if (!res.ok) throw await driveError(res, "Checking the target folder")
  const data = await res.json().catch(() => ({}))
  const parents: string[] = Array.isArray(data.parents) ? data.parents : []
  if (!parents.includes(parentId)) {
    throw new DriveApiError("Refusing to write: the target folder is not inside the configured export folder.", 403)
  }
}

export async function uploadFile(opts: {
  name: string
  buffer: Buffer
  mimeType: string
  folderId: string
}): Promise<{ id: string; name: string; size: number }> {
  const boundary = `shehab${Date.now().toString(36)}${randomBytes(6).toString("hex")}`
  const metadata = JSON.stringify({ name: opts.name, parents: [opts.folderId] })
  const head = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
      `--${boundary}\r\nContent-Type: ${opts.mimeType}\r\n\r\n`
  )
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`)
  const body = Buffer.concat([head, opts.buffer, tail])

  const res = await fetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id,name,size&supportsAllDrives=true`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await getAccessToken()}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
      "Content-Length": String(body.byteLength),
    },
    body: new Uint8Array(body),
    cache: "no-store",
  })
  if (!res.ok) throw await driveError(res, `Uploading ${opts.name}`)
  const data = await res.json().catch(() => ({}))
  if (!data.id) throw new DriveApiError(`Drive accepted ${opts.name} but returned no id.`, 502)
  return { id: String(data.id), name: String(data.name || opts.name), size: Number(data.size || opts.buffer.byteLength) }
}

// Small helper the routes use to answer with a readable message instead of a stack trace.
export function driveErrorResponse(e: any): { message: string; status: number; notConfigured?: boolean; notConnected?: boolean } {
  if (e instanceof DriveNotConfiguredError) return { message: e.message, status: 503, notConfigured: true }
  if (e instanceof DriveNotConnectedError) return { message: e.message, status: 503, notConnected: true }
  if (e instanceof DriveApiError) return { message: e.message, status: e.status }
  console.error("Unexpected Drive error:", e)
  return { message: "Unexpected error while talking to Google Drive.", status: 500 }
}

export function randomState(): string {
  return createHash("sha256").update(randomBytes(32)).digest("hex").slice(0, 32)
}
