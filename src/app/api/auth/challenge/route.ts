import { NextResponse } from "next/server"
import { issueChallenge } from "@/lib/bot-check"

export const dynamic = "force-dynamic"

// Hands the login and registration forms a signed, short-lived challenge.
// When no signing secret exists the route says so and the forms skip the check.
export async function GET() {
  const challenge = issueChallenge()
  return NextResponse.json(challenge ?? { disabled: true }, {
    headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" },
  })
}
