"use client"

import * as React from "react"
import { subscribeToPush } from "@/app/actions/push"
import { BellRing, X } from "lucide-react"
import { usePathname } from "next/navigation"
import { useLanguage } from "@/lib/i18n/context"

export function PushNotificationManager() {
  const [permission, setPermission] = React.useState<NotificationPermission>("default")
  const [showPrompt, setShowPrompt] = React.useState(false)
  const pathname = usePathname()
  const { locale } = useLanguage()
  const ar = locale === "ar"

  React.useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return
    
    setPermission(Notification.permission)

    if (Notification.permission === "default") {
      // Never show on the landing page; wait for real interaction, then 30s
      if (pathname !== "/" && !localStorage.getItem("push-prompt-dismissed")) {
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
      registerServiceWorkerAndSubscribe()
    }
  }, [])

  const registerServiceWorkerAndSubscribe = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      })

      await subscribeToPush(JSON.parse(JSON.stringify(subscription)))
    } catch (e) {
      console.error("Push registration failed", e)
    }
  }

  const handleEnable = async () => {
    const perm = await Notification.requestPermission()
    setPermission(perm)
    setShowPrompt(false)
    if (perm === "granted") {
      await registerServiceWorkerAndSubscribe()
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    localStorage.setItem("push-prompt-dismissed", "true")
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
        </div>
      </div>
    </div>
  )
}
