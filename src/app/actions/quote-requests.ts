"use server"

import { headers, cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { ensureQuoteRequestTable } from "@/lib/ensure-quote-table"
import {
  QUOTE_BURST,
  QUOTE_COOKIE,
  QUOTE_COOKIE_MAX_AGE_S,
  clientIpFromHeaders,
  hasSubmittedRecently,
  hashIp,
  makeSubmissionCookie,
  verifyQuoteToken,
} from "@/lib/quote-guard"

// Public "Request a Quote" form.
//
// Abuse protection, all local (no third-party service):
//  - a honeypot field a person never fills,
//  - a signed timestamp from the page render, so a submission that arrives faster than a
//    person could type is dropped,
//  - a per-address limit counted in the database.
// Nothing here hard-blocks a plausible human: over the limit the request is still saved,
// it is only flagged for the admin to review or delete.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const MAX_LENGTH: Record<string, number> = {
  company: 200,
  email: 200,
  languages: 200,
  dataType: 40,
  volume: 200,
  deadline: 60,
  notes: 2000,
}

// The hidden field. A person never sees it, so any value at all means a bot.
const HONEYPOT_FIELD = "website"

export type QuoteResult = {
  success: boolean
  /** This device already sent a request in the last 24 hours; nothing new was stored. */
  already?: boolean
  field?: string
  code?: "required" | "email" | "tooLong" | "unavailable"
}

export async function submitQuoteRequest(formData: FormData): Promise<QuoteResult> {
  const value = (key: string) => ((formData.get(key) as string) || "").trim()

  // 1. Honeypot. Answer exactly like a success and store nothing, so a bot learns nothing.
  if (value(HONEYPOT_FIELD)) {
    console.warn("[quote] dropped a submission that filled the honeypot field")
    return { success: true }
  }

  // 2. Time on form. The token is signed at page render, so it cannot be faked or reset
  //    by a client-side timer. Missing, unsigned or implausibly fast: dropped silently.
  const token = verifyQuoteToken(value("formToken"))
  if (!token.ok) {
    console.warn(`[quote] dropped a submission with an unusable form token (${token.reason})`)
    return { success: true }
  }
  if (token.tooFast) {
    console.warn(`[quote] dropped a submission that arrived after ${token.ageMs} ms`)
    return { success: true }
  }

  // 3. One request per device per day. The cookie is signed, so clearing it is the only way
  //    around this, and that is exactly what the address-level flag below is for.
  const cookieStore = await cookies()
  if (hasSubmittedRecently(cookieStore.get(QUOTE_COOKIE)?.value)) {
    return { success: true, already: true }
  }

  const company = value("company")
  const email = value("email")
  const languages = value("languages")
  const dataType = value("dataType")
  const volume = value("volume")
  const deadline = value("deadline")
  const notes = value("notes")

  if (!company) return { success: false, field: "company", code: "required" }
  if (!email) return { success: false, field: "email", code: "required" }
  if (!EMAIL_RE.test(email)) return { success: false, field: "email", code: "email" }
  if (!languages) return { success: false, field: "languages", code: "required" }
  if (!dataType) return { success: false, field: "dataType", code: "required" }

  const values: Record<string, string> = { company, email, languages, dataType, volume, deadline, notes }
  for (const [field, v] of Object.entries(values)) {
    if (v.length > MAX_LENGTH[field]) return { success: false, field, code: "tooLong" }
  }

  try {
    // The table is created (and upgraded with the abuse columns) on first use: this repo
    // has no migration history, so the deploy does not touch the database.
    await ensureQuoteRequestTable()

    // 4. Address-level burst detection. This never blocks a submission; it only marks it
    //    for the admin, so a colleague behind the same office address is never turned away.
    const requestHeaders = await headers()
    const ipHash = hashIp(clientIpFromHeaders(requestHeaders))
    let flagged = false
    let flagReason: string | null = null

    if (ipHash) {
      const now = Date.now()
      const hourAgo = new Date(now - 60 * 60 * 1000)
      const dayAgo = new Date(now - 24 * 60 * 60 * 1000)
      const [lastHour, lastDay] = await Promise.all([
        prisma.quoteRequest.count({ where: { ipHash, createdAt: { gte: hourAgo } } }),
        prisma.quoteRequest.count({ where: { ipHash, createdAt: { gte: dayAgo } } }),
      ])
      if (lastHour >= QUOTE_BURST.perHour || lastDay >= QUOTE_BURST.perDay) {
        flagged = true
        flagReason = `${lastHour} requests in the last hour, ${lastDay} in the last 24 hours from the same address`
        console.warn(`[quote] stored a request flagged as suspicious: ${flagReason}`)
      }
    }

    await prisma.quoteRequest.create({
      data: {
        company,
        email,
        languages,
        dataType,
        volume: volume || null,
        deadline: deadline || null,
        notes: notes || null,
        ipHash,
        flagged,
        flagReason,
      },
    })

    // Remember this device for a day, so a second submit says "we already have it".
    cookieStore.set(QUOTE_COOKIE, makeSubmissionCookie(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: QUOTE_COOKIE_MAX_AGE_S,
    })

    return { success: true }
  } catch (e: any) {
    // Includes the ensure failing because the table lacks a column: log loudly rather than
    // writing a row that is missing the abuse flags.
    console.error("submitQuoteRequest failed:", e?.message || e)
    return { success: false, code: "unavailable" }
  }
}

// ---------------------------------------------------------------- admin

async function requireQuoteAdmin(): Promise<{ id: string } | null> {
  const cookieStore = await cookies()
  const userId = cookieStore.get("userId")?.value
  if (!userId) return null
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } })
  if (!user || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) return null
  return { id: userId }
}

export async function deleteQuoteRequest(id: string): Promise<{ success: boolean; error?: string }> {
  const admin = await requireQuoteAdmin()
  if (!admin) return { success: false, error: "Not allowed" }
  try {
    await ensureQuoteRequestTable()
    await prisma.quoteRequest.delete({ where: { id } })
    revalidatePath("/admin/quote-requests")
    return { success: true }
  } catch (e: any) {
    console.error("deleteQuoteRequest failed:", e?.message || e)
    return { success: false, error: "Could not delete this request." }
  }
}

export async function deleteFlaggedQuoteRequests(): Promise<{ success: boolean; deleted?: number; error?: string }> {
  const admin = await requireQuoteAdmin()
  if (!admin) return { success: false, error: "Not allowed" }
  try {
    await ensureQuoteRequestTable()
    const result = await prisma.quoteRequest.deleteMany({ where: { flagged: true } })
    revalidatePath("/admin/quote-requests")
    return { success: true, deleted: result.count }
  } catch (e: any) {
    console.error("deleteFlaggedQuoteRequests failed:", e?.message || e)
    return { success: false, error: "Could not delete the flagged requests." }
  }
}
