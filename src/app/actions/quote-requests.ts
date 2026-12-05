"use server"

import { prisma } from "@/lib/prisma"
import { ensureQuoteRequestTable } from "@/lib/ensure-quote-table"

// Public "Request a Quote" form. There is no rate limiting here on purpose: a real
// person must never be blocked from asking for a quote.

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

export type QuoteResult = {
  success: boolean
  field?: string
  code?: "required" | "email" | "tooLong" | "unavailable"
}

export async function submitQuoteRequest(formData: FormData): Promise<QuoteResult> {
  const value = (key: string) => ((formData.get(key) as string) || "").trim()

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
    // The table is created on first use: this repo has no migration history, so the deploy
    // does not touch the database. Both statements are idempotent.
    await ensureQuoteRequestTable()
    await prisma.quoteRequest.create({
      data: {
        company,
        email,
        languages,
        dataType,
        volume: volume || null,
        deadline: deadline || null,
        notes: notes || null,
      },
    })
    return { success: true }
  } catch (e: any) {
    // Before the table exists this fails; say so plainly instead of crashing the page.
    console.error("submitQuoteRequest failed:", e?.message || e)
    return { success: false, code: "unavailable" }
  }
}
