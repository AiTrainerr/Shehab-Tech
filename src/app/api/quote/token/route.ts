import { NextResponse } from "next/server"
import { mintQuoteToken } from "@/lib/quote-guard"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// Hands the quote form a signed "when this page was rendered" token.
export async function GET() {
  return NextResponse.json(
    { token: mintQuoteToken() },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  )
}
