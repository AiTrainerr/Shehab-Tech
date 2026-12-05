"use client"

import * as React from "react"
import Link from "next/link"
import { Bell, X, CheckCheck, BellRing } from "lucide-react"

type Notification = {
  id: string
  title: string
  content: string
  isRead: boolean
  link?: string | null
  createdAt: string
}

import { ensurePushSubscription } from "@/components/push-notification-manager"

// Muting the notification sound is remembered on this device.
function soundMuted() {
  try { return localStorage.getItem("notif-sound-muted") === "true" } catch { return false }
}

// Only used if the sound file cannot play: a soft two-note chime.
function playFallbackChime() {
  if (soundMuted()) return
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()

    const master = ctx.createGain()
    master.gain.value = 0.12
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = 3200
    master.connect(filter)
    filter.connect(ctx.destination)

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator()
      const gainNode = ctx.createGain()
      osc.type = "triangle"
      osc.frequency.value = freq
      osc.connect(gainNode)
      gainNode.connect(master)
      const t = ctx.currentTime + start
      gainNode.gain.setValueAtTime(0, t)
      gainNode.gain.linearRampToValueAtTime(1, t + 0.02)
      gainNode.gain.exponentialRampToValueAtTime(0.001, t + duration)
      osc.start(t)
      osc.stop(t + duration + 0.05)
    }

    playTone(1318.5, 0, 0.28)
    playTone(987.8, 0.14, 0.34)
    setTimeout(() => { try { ctx.close() } catch {} }, 900)
  } catch (e) {
    // Audio not supported
  }
}

// The chosen notification sound: "Marimba Bloop 1" by floraphonic, Pixabay Content
// License. Kept as a small file in /public/sounds/notification.mp3.
const SOUND_SRC = "/sounds/notification.mp3"
let soundEl: HTMLAudioElement | null = null

function playNotificationSound() {
  if (soundMuted()) return
  try {
    if (!soundEl) {
      soundEl = new Audio(SOUND_SRC)
      soundEl.preload = "auto"
      soundEl.volume = 0.6
    }
    soundEl.currentTime = 0
    const played = soundEl.play()
    if (played && typeof played.catch === "function") {
      // A browser that blocks playback should still make some sound.
      played.catch(() => playFallbackChime())
    }
  } catch {
    playFallbackChime()
  }
}

function showBrowserNotification(title: string, content: string, linkUrl?: string | null) {
  if (typeof window === "undefined" || !("Notification" in window)) return

  const show = () => {
    const notif = new window.Notification(title, {
      body: content,
      icon: "/favicon.ico"
    })
    
    notif.onclick = () => {
      window.focus()
      if (linkUrl) {
        window.location.href = linkUrl
      }
      notif.close()
    }
  }

  if (window.Notification.permission === "granted") {
    show()
  } else if (window.Notification.permission !== "denied") {
    window.Notification.requestPermission().then(permission => {
      if (permission === "granted") {
        show()
      }
    })
  }
}

export function NotificationBell({ userId }: { userId: string }) {
  const [notifications, setNotifications] = React.useState<Notification[]>([])
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [animate, setAnimate] = React.useState(false)
  const prevCountRef = React.useRef<number | null>(null)
  const dropdownRef = React.useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter(n => !n.isRead).length

  // Fetch notifications
  const fetchNotifications = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications?userId=${userId}`, { cache: "no-store" })
      if (!res.ok) return
      const data: Notification[] = await res.json()
      
      const newUnread = data.filter(n => !n.isRead).length
      const prevUnread = prevCountRef.current

      if (prevUnread !== null && newUnread > prevUnread) {
        // New notification arrived!
        playNotificationSound()
        setAnimate(true)
        setTimeout(() => setAnimate(false), 1500)

        // Find the newest unread notification
        const newest = data.find(n => !n.isRead)
        if (newest) {
          showBrowserNotification(newest.title, newest.content, newest.link)
        }
      }

      prevCountRef.current = newUnread
      setNotifications(data)
    } catch (e) {
      // silently fail
    }
  }, [userId])

  // Ask for permission from a real tap, never on page load: browsers ignore or
  // penalise a prompt that appears without one.
  const [pushPermission, setPushPermission] = React.useState<string>("granted")
  React.useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushPermission(Notification.permission)
    }
  }, [])

  const enablePhoneNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return
    const perm = await Notification.requestPermission()
    setPushPermission(perm)
    if (perm === "granted") await ensurePushSubscription()
  }

  // ⚡ API OPTIMIZATION: Smart polling (35s interval, pauses when tab is hidden, immediate refresh on tab focus)
  React.useEffect(() => {
    fetchNotifications()

    const interval = setInterval(() => {
      // Don't waste API calls if the user is in another tab or minimized
      if (typeof document !== "undefined" && document.hidden) return
      fetchNotifications()
    }, 35000)

    const handleFocus = () => {
      fetchNotifications()
    }

    window.addEventListener("focus", handleFocus)
    return () => {
      clearInterval(interval)
      window.removeEventListener("focus", handleFocus)
    }
  }, [fetchNotifications])

  // Close on outside click
  React.useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [])

  const markAllRead = async () => {
    setLoading(true)
    try {
      await fetch("/api/notifications/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId })
      })
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
      prevCountRef.current = 0
    } catch (e) {}
    setLoading(false)
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => { setOpen(o => !o); if (!open && unreadCount > 0) markAllRead() }}
        className={`relative p-2 rounded-xl hover:bg-card transition-all ${animate ? "text-primary" : "text-foreground/70"}`}
        title="Notifications"
      >
        {animate ? (
          <BellRing className="w-5 h-5 animate-bounce text-primary" />
        ) : (
          <Bell className="w-5 h-5" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-lg animate-pulse">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <div
            className="fixed inset-0 bg-black/40 z-40 md:hidden"
            onClick={() => setOpen(false)}
          />

          {/* Panel — full screen on mobile, dropdown on desktop */}
          <div className="
            fixed inset-x-2 top-20 z-50
            md:absolute md:inset-auto md:right-0 md:top-12 md:w-96
            bg-card border border-border rounded-2xl shadow-2xl overflow-hidden
            max-h-[80vh] flex flex-col
          ">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-background/50 shrink-0">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                <span className="font-bold text-sm">Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] font-black rounded-full">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    disabled={loading}
                    className="text-xs text-primary font-bold flex items-center gap-1 hover:underline disabled:opacity-50"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="p-1 text-foreground/40 hover:text-foreground rounded-lg hover:bg-background transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Turn-on row: the only place permission is requested, from a real tap */}
            {pushPermission !== "granted" && (
              <button
                onClick={enablePhoneNotifications}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-primary bg-primary/5 border-b border-border hover:bg-primary/10 transition-colors shrink-0"
              >
                <BellRing className="w-3.5 h-3.5" />
                Turn on phone notifications
              </button>
            )}

            {/* List */}
            <ul className="overflow-y-auto divide-y divide-border flex-1">
              {notifications.length === 0 ? (
                <li className="p-8 text-center text-foreground/50">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-semibold">No notifications yet</p>
                </li>
              ) : (
                notifications.slice(0, 20).map(n => (
                  <li key={n.id} className={`transition-colors ${!n.isRead ? "bg-primary/5" : ""}`}>
                    {n.link ? (
                      <Link href={n.link} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-card/80 transition-colors">
                        <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${!n.isRead ? "bg-primary" : "bg-transparent"}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold">{n.title}</p>
                          <p className="text-xs text-foreground/60 mt-0.5 line-clamp-2">{n.content}</p>
                          <p className="text-[10px] text-foreground/40 mt-1">
                            {new Date(n.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <div className="flex gap-3 px-4 py-3">
                        <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${!n.isRead ? "bg-primary" : "bg-transparent"}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold">{n.title}</p>
                          <p className="text-xs text-foreground/60 mt-0.5 line-clamp-2">{n.content}</p>
                          <p className="text-[10px] text-foreground/40 mt-1">
                            {new Date(n.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    )}
                  </li>
                ))
              )}
            </ul>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="px-4 py-3 border-t border-border bg-background/50 shrink-0">
                <Link
                  href="/member/notifications"
                  onClick={() => setOpen(false)}
                  className="text-xs font-bold text-primary hover:underline w-full text-center block"
                >
                  View all notifications →
                </Link>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

