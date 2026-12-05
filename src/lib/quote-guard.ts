// Abuse protection for the public quote form. Everything here is local to the app:
// no third-party service, no new account, no external call.
//
// - mintQuoteToken / verifyQuoteToken: a timestamped, HMAC-signed token handed out when
//   the page loads, so the server can tell how long the form was on screen. A client-side
//   timer alone would be worthless: a bot simply would not wait.
// - hashIp: the rate limiter keys on a hash, never the raw address.
//
// The signing key comes from QUOTE_FORM_SECRET when set, otherwise from a hash of
// DATABASE_URL, so nothing new has to be provisioned for this to work.

import { createHash, createHmac, timingSafeEqual } from "crypto"

const MIN_FORM_MS = 2500 // faster than this is not a person filling four fields
const MAX_TOKEN_AGE_MS = 24 * 60 * 60 * 1000 // a page left open for a day still counts

function signingKey(): string {
  const explicit = (process.env.QUOTE_FORM_SECRET || "").trim()
  if (explicit) return explicit
  return createHash("sha256").update(process.env.DATABASE_URL || "shehab-quote-form").digest("hex")
}

function sign(ts: string): string {
  return createHmac("sha256", signingKey()).update(ts).digest("base64url")
}

export function mintQuoteToken(now: number = Date.now()): string {
  const ts = String(now)
  return `${ts}.${sign(ts)}`
}

export type TokenCheck =
  | { ok: true; ageMs: number; tooFast: boolean; stale: boolean }
  | { ok: false; reason: "missing" | "malformed" | "bad-signature" }

export function verifyQuoteToken(token: string | null | undefined): TokenCheck {
  if (!token) return { ok: false, reason: "missing" }
  const parts = token.split(".")
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: "malformed" }
  const ts = parts[0] as string
  const sig = parts[1] as string

  const expected = Buffer.from(sign(ts))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, reason: "bad-signature" }
  }

  const started = Number(ts)
  if (!Number.isFinite(started) || started <= 0) return { ok: false, reason: "malformed" }
  const ageMs = Date.now() - started
  return {
    ok: true,
    ageMs,
    tooFast: ageMs >= 0 && ageMs < MIN_FORM_MS,
    stale: ageMs > MAX_TOKEN_AGE_MS,
  }
}

export function hashIp(ip: string | null | undefined): string | null {
  const value = (ip || "").trim().toLowerCase()
  if (!value) return null
  return createHmac("sha256", signingKey()).update(value).digest("hex")
}

// The address as Vercel forwards it. Vercel sets x-forwarded-for and x-real-ip.
export function clientIpFromHeaders(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for")
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  }
  return headers.get("x-real-ip")?.trim() || null
}

// One request per device per day is enforced by a signed cookie. These numbers are only
// the burst thresholds that flag an address for review; they never block a person, and a
// shared office address does not stop anyone from sending a request.
export const QUOTE_BURST = { perHour: 3, perDay: 10 }

// The cookie that remembers "this device already sent a request today".
export const QUOTE_COOKIE = "quote_sent"
export const QUOTE_COOKIE_MAX_AGE_S = 24 * 60 * 60

export function makeSubmissionCookie(): string {
  return mintQuoteToken()
}

export function hasSubmittedRecently(cookieValue: string | null | undefined): boolean {
  const check = verifyQuoteToken(cookieValue)
  if (!check.ok) return false
  return check.ageMs >= 0 && check.ageMs < QUOTE_COOKIE_MAX_AGE_S * 1000
}
