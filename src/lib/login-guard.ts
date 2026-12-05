// Login throttling, deliberately gentle.
//
// One rule only: ten wrong passwords on the same account inside fifteen minutes, then a
// five minute wait. There is no limit per network address on purpose: many people share
// one office, cafe or carrier IP, and one person's typos must never lock out anyone else.
//
// Failures are counted from the audit log, so no new table is needed. Every counted
// failure is written as an AuditLog row.
import { prisma } from "@/lib/prisma"

export const LOGIN_WINDOW_MINUTES = 15 // how far back wrong passwords are counted
export const ACCOUNT_MAX_FAILURES = 10 // wrong passwords before the short wait
export const ACCOUNT_LOCK_MINUTES = 5 // how long the wait lasts

const ACTION = "LOGIN_FAILED"

export function clientIp(h: Headers): string {
  const forwarded = h.get("x-forwarded-for") || ""
  const first = forwarded.split(",")[0].trim()
  return first || h.get("x-real-ip") || "unknown"
}

export type ThrottleState = { blocked: boolean; minutesLeft: number; scope: "account" | null }

export async function checkLoginThrottle(email: string): Promise<ThrottleState> {
  try {
    return await checkLoginThrottleUnsafe(email)
  } catch (e) {
    // Never lock people out because the counter store is unavailable.
    console.error("checkLoginThrottle failed:", e)
    return { blocked: false, minutesLeft: 0, scope: null }
  }
}

async function checkLoginThrottleUnsafe(email: string): Promise<ThrottleState> {
  const since = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60000)
  const accountKey = `${ACTION}:${email}`

  const recent = await prisma.auditLog.findMany({
    where: { action: ACTION, details: accountKey, createdAt: { gte: since } },
    select: { createdAt: true },
    orderBy: { createdAt: "desc" },
    take: ACCOUNT_MAX_FAILURES,
  })

  if (recent.length < ACCOUNT_MAX_FAILURES) {
    return { blocked: false, minutesLeft: 0, scope: null }
  }

  // The wait runs from the last wrong password, so someone who stops trying is free
  // again five minutes later without doing anything.
  const lastFailure = recent[0].createdAt.getTime()
  const waited = Date.now() - lastFailure
  if (waited >= ACCOUNT_LOCK_MINUTES * 60000) {
    return { blocked: false, minutesLeft: 0, scope: null }
  }

  const minutesLeft = Math.max(1, Math.ceil((ACCOUNT_LOCK_MINUTES * 60000 - waited) / 60000))
  return { blocked: true, minutesLeft, scope: "account" }
}

// Records a wrong password. The address is kept for the record but is never used to
// block anybody.
export async function recordLoginFailure(email: string, ip: string) {
  try {
    await prisma.auditLog.create({
      data: {
        action: ACTION,
        details: `${ACTION}:${email}`,
        ipAddress: ip && ip !== "unknown" ? ip : null,
        username: email,
      },
    })
  } catch (e) {
    console.error("recordLoginFailure failed:", e)
  }
}

export function throttleMessage(minutes: number) {
  const ar = `كلمة المرور اتكتبت غلط ١٠ مرات على الحساب ده. جرّب تاني بعد ${minutes} دقيقة.`
  const en = `Wrong password 10 times on this account. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`
  return `${ar}\n${en}`
}

export const CAPTCHA_REQUIRED_MESSAGE =
  "أكمل التحقق إنك مش روبوت الأول.\nPlease complete the human check first."
