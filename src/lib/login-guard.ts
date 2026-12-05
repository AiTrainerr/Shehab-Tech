// Login throttling: per account and per IP, counted from the audit log so no new
// database table is needed. Every failed attempt is written as an AuditLog row.
import { prisma } from "@/lib/prisma"

export const LOGIN_WINDOW_MINUTES = 15
export const ACCOUNT_MAX_FAILURES = 5
export const IP_MAX_FAILURES = 25
const ACTION = "LOGIN_FAILED"

export function clientIp(h: Headers): string {
  const forwarded = h.get("x-forwarded-for") || ""
  const first = forwarded.split(",")[0].trim()
  return first || h.get("x-real-ip") || "unknown"
}

export type ThrottleState = { blocked: boolean; minutesLeft: number; scope: "account" | "ip" | null }

function minutesLeftUntil(ts: Date, now: number) {
  const ms = ts.getTime() + LOGIN_WINDOW_MINUTES * 60000 - now
  return Math.max(1, Math.ceil(ms / 60000))
}

export async function checkLoginThrottle(email: string, ip: string): Promise<ThrottleState> {
  try {
    return await checkLoginThrottleUnsafe(email, ip)
  } catch (e) {
    // Never lock people out because the counter store is unavailable.
    console.error("checkLoginThrottle failed:", e)
    return { blocked: false, minutesLeft: 0, scope: null }
  }
}

async function checkLoginThrottleUnsafe(email: string, ip: string): Promise<ThrottleState> {
  const since = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60000)
  const accountKey = `${ACTION}:${email}`

  const [accountRows, ipRows] = await Promise.all([
    prisma.auditLog.findMany({
      where: { action: ACTION, details: accountKey, createdAt: { gte: since } },
      select: { createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
    ip && ip !== "unknown"
      ? prisma.auditLog.findMany({
          where: { action: ACTION, ipAddress: ip, createdAt: { gte: since } },
          select: { createdAt: true },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : Promise.resolve([] as { createdAt: Date }[]),
  ])

  const now = Date.now()
  if (accountRows.length >= ACCOUNT_MAX_FAILURES) {
    return { blocked: true, minutesLeft: minutesLeftUntil(accountRows[0].createdAt, now), scope: "account" }
  }
  if (ipRows.length >= IP_MAX_FAILURES) {
    return { blocked: true, minutesLeft: minutesLeftUntil(ipRows[0].createdAt, now), scope: "ip" }
  }
  return { blocked: false, minutesLeft: 0, scope: null }
}

export async function recordLoginFailure(email: string, ip: string) {
  try {
    await prisma.auditLog.create({
      data: {
        action: ACTION,
        details: `${ACTION}:${email}`,
        ipAddress: ip || null,
        username: email,
      },
    })
  } catch (e) {
    console.error("recordLoginFailure failed:", e)
  }
}

export function throttleMessage(minutes: number, scope: "account" | "ip" | null) {
  const ar =
    scope === "ip"
      ? `محاولات دخول كثيرة من نفس الشبكة. جرّب تاني بعد ${minutes} دقيقة.`
      : `تم إيقاف تسجيل الدخول مؤقتاً بعد محاولات فاشلة كثيرة على هذا الحساب. جرّب تاني بعد ${minutes} دقيقة.`
  const en = `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`
  return `${ar}\n${en}`
}

export const CAPTCHA_REQUIRED_MESSAGE =
  "أكمل التحقق إنك مش روبوت الأول.\nPlease complete the human check first."
