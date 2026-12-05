// Self-hosted bot check for the login and registration forms. No external service and
// no new secret: the challenge is signed with a key derived from a secret that is
// already in the app's environment.
//
// Flow: the page asks /api/auth/challenge for a random challenge plus a signature and
// a difficulty. The browser has to find a number whose SHA-256 with the challenge has
// that many leading zero bits (a small proof of work, done while the person types).
// The server re-checks the signature, the age and the proof before touching Supabase.
//
// It fails open: if no signing secret is configured, or the check itself throws, the
// person is let through. It must never lock anybody out.
import crypto from "node:crypto"

const KEY_LABEL = "shehab-tech/bot-check/v1"
const MAX_AGE_MS = 10 * 60 * 1000
export const BOT_CHECK_DIFFICULTY = 14 // leading zero bits

function rawSecret(): string | null {
  return (
    process.env.CRON_SECRET ||
    process.env.CLOUDINARY_API_SECRET ||
    process.env.VAPID_PRIVATE_KEY ||
    null
  )
}

function signingKey(): Buffer | null {
  const secret = rawSecret()
  if (!secret) return null
  return crypto.createHmac("sha256", secret).update(KEY_LABEL).digest()
}

export function botCheckEnabled(): boolean {
  return signingKey() !== null
}

export function issueChallenge() {
  const key = signingKey()
  if (!key) return null
  const challenge = crypto.randomBytes(16).toString("hex")
  const ts = Date.now()
  const sig = crypto.createHmac("sha256", key).update(`${challenge}.${ts}`).digest("hex")
  return { challenge, ts, sig, difficulty: BOT_CHECK_DIFFICULTY }
}

export function leadingZeroBits(buf: Buffer): number {
  let bits = 0
  for (const byte of buf) {
    if (byte === 0) {
      bits += 8
      continue
    }
    bits += Math.clz32(byte) - 24
    break
  }
  return bits
}

export type BotCheckInput = {
  challenge?: string | null
  ts?: string | null
  sig?: string | null
  solution?: string | null
  honeypot?: string | null
}

export type BotCheckResult = { ok: boolean; retryable: boolean; reason: string }

export function verifyBotCheck(input: BotCheckInput): BotCheckResult {
  const key = signingKey()
  if (!key) return { ok: true, retryable: false, reason: "disabled" }

  try {
    // A field a person never sees or fills. Anything in it is an automated client.
    if (input.honeypot) return { ok: false, retryable: false, reason: "honeypot" }

    const challenge = (input.challenge || "").trim()
    const ts = parseInt(input.ts || "0", 10)
    const sig = (input.sig || "").trim()
    const solution = (input.solution || "").trim()
    if (!challenge || !ts || !sig || !solution) {
      return { ok: false, retryable: true, reason: "missing" }
    }

    const expected = crypto.createHmac("sha256", key).update(`${challenge}.${ts}`).digest("hex")
    const a = Buffer.from(expected, "hex")
    const b = Buffer.from(sig, "hex")
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, retryable: true, reason: "bad-signature" }
    }

    const age = Date.now() - ts
    if (age < 0 || age > MAX_AGE_MS) {
      return { ok: false, retryable: true, reason: "expired" }
    }

    const digest = crypto.createHash("sha256").update(`${challenge}:${solution}`).digest()
    if (leadingZeroBits(digest) < BOT_CHECK_DIFFICULTY) {
      return { ok: false, retryable: true, reason: "bad-solution" }
    }

    return { ok: true, retryable: false, reason: "ok" }
  } catch (e) {
    console.error("verifyBotCheck failed:", e)
    return { ok: true, retryable: false, reason: "error" }
  }
}
