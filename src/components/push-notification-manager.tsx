"use client"

import * as React from "react"
import { subscribeToPush } from "@/app/actions/push"
import { BellRing, X } from "lucide-react"
import { usePathname } from "next/navigation"
import { useLanguage } from "@/lib/i18n/context"

// The VAPID public key has to be present at build time. When it is missing, the browser
// refuses to subscribe and the person silently gets no notifications at all, so say so
// in the console instead of failing quietly.
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

const DISMISS_KEY = "push-prompt-dismissed-at"
const DISMISS_DAYS = 14

function dismissedRecently() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0)
    return at > 0 && Date.now() - at < DISMISS_DAYS * 86400000
  } catch {
    return false
  }
}

export type PushSetupResult = "ok" | "unsupported" | "denied" | "no-key" | "error"

// Registers the service worker and makes sure this browser has a saved push
// subscription. Safe to call repeatedly: it reuses an existing subscription and only
// asks the browser for a new one when there is none.
export async function ensurePushSubscription(): Promise<PushSetupResult> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window)) {
    return "unsupported"
  }
  if (Notification.permission !== "granted") return "denied"
  if (!VAPID_PUBLIC_KEY) {
    console.error(
      "[push] NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing from this build, so push notifications cannot be subscribed. Add it to the deployment environment and rebuild."
    )
    return "no-key"
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js")
    await navigator.serviceWorker.ready

    let subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: VAPID_PUBLIC_KEY,
      })
    }

    const result = await subscribeToPush(JSON.parse(JSON.stringify(subscription)))
    if (!result || result.success !== true) {
      console.error("[push] could not save this browser's subscription:", (result as any)?.error)
      return "error"
    }
    return "ok"
  } catch (e) {
    console.error("[push] subscription failed:", e)
    return "error"
  }
}

export function PushNotificationManager() {
  const [permission, setPermission] = React.useState<NotificationPermission>("default")
  const [showPrompt, setShowPrompt] = React.useState(false)
  const [problem, setProblem] = React.useState<string | null>(null)
  const pathname = usePathname()
  const { locale } = useLanguage()
  const ar = locale === "ar"

  React.useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return

    setPermission(Notification.permission)

    if (Notification.permission === "default") {
      // Never show on the landing page; wait for real interaction, then 30s.
      // A dismissal only pauses the prompt, so someone who dismissed it by accident
      // still gets asked again later.
      if (pathname !== "/" && !dismissedRecently()) {
        let timer: ReturnType<typeof setTimeout> | undefined
        const events = ["scroll", "click", "keydown"] as const
        const start = () => {
          events.forEach((e) => window.removeEventListener(e, start))
          timer = setTimeout(() => {
            try { window.dispatchEvent(new Event("push-prompt-open")) } catch (e) {}
            setShowPrompt(true)
          }, 30000)
        }
        events.forEach((e) => window.addEventListener(e, start, { passive: true }))
        return () => {
          events.forEach((e) => window.removeEventListener(e, start))
          if (timer) clearTimeout(timer)
        }
      }
    }

  }, [pathname])

  React.useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return
    if (Notification.permission === "granted") {
      void ensurePushSubscription()
    }
  }, [])

  const handleEnable = async () => {
    const perm = await Notification.requestPermission()
    setPermission(perm)
    setShowPrompt(false)
    if (perm !== "granted") return
    const result = await ensurePushSubscription()
    if (result === "no-key" || result === "error") {
      setProblem(
        ar
          ? "تعذّر تفعيل إشعارات الهاتف على هذا المتصفح. جرّب متصفح آخر أو أبلغ الإدارة."
          : "This browser could not be set up for phone notifications. Try another browser or tell the team."
      )
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch {}
  }

  if (problem) {
    return (
      <div className="fixed top-20 end-4 z-50 max-w-sm w-full">
        <div className="bg-card border border-red-500/30 shadow-2xl rounded-2xl p-4 flex gap-3">
          <p className="text-xs text-foreground/70 flex-1">{problem}</p>
          <button onClick={() => setProblem(null)} className="p-1 text-foreground/40 hover:text-foreground/80">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  if (!showPrompt) return null

  return (
    <div className="fixed top-20 end-4 z-50 animate-in slide-in-from-right fade-in duration-500 max-w-sm w-full">
      <div className="bg-card border border-primary/20 shadow-2xl rounded-2xl p-4 flex gap-3 relative overflow-hidden">
        <div className="absolute top-0 start-0 w-1 h-full bg-primary" />
        
        <button onClick={handleDismiss} className="absolute top-2 end-2 p-1 text-foreground/40 hover:text-foreground/80 transition-colors">
          <X className="w-4 h-4" />
        </button>

        <div className="p-2 bg-primary/10 text-primary rounded-xl shrink-0 h-fit">
          <BellRing className="w-6 h-6 animate-pulse" />
        </div>
        <div>
          <h3 className="font-bold text-sm text-foreground">{ar ? "تفعيل الإشعارات الفورية" : "Enable instant notifications"}</h3>
          <p className="text-xs text-foreground/60 mt-1 mb-3 leading-relaxed">
            {ar ? "لا تفوت أي مشروع جديد أو موافقة من الإدارة! قم بتفعيل الإشعارات الآن لتصلك فوراً على هاتفك." : "Never miss a new project or an approval from the team. Turn on notifications to get them instantly on your phone."}
          </p>
          <button 
            onClick={handleEnable}
            className="w-full py-2 bg-primary text-primary-foreground font-bold text-xs rounded-lg hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
          >
            {ar ? "تفعيل الآن" : "Enable now"}
          </button>
          <p className="text-[10px] text-foreground/40 mt-2 leading-snug">
            {ar
              ? "على الآيفون: أضف الموقع إلى الشاشة الرئيسية من زر المشاركة، ثم افتحه من الأيقونة وفعّل الإشعارات."
              : "On iPhone: add this site to your Home Screen from the Share menu, open it from the icon, then turn notifications on."}
          </p>
        </div>
      </div>
    </div>
  )
}
