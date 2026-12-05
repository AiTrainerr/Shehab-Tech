import { NextResponse } from "next/server"

// The id of the deployment that is serving this request. The client compares it with
// the id it saw when the page loaded, so it can tell the user to reload after a deploy.
export const dynamic = "force-dynamic"

export async function GET() {
  const id =
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    "dev"
  return NextResponse.json(
    { id },
    { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } }
  )
}
