"use client"

import * as React from "react"
import { RefreshCw } from "lucide-react"

// Shows a small banner when the open page belongs to an older deployment than the one
// now serving the site. Without it the user only finds out when an upload fails with
// "Server Action ... was not found on the server".
export function StaleBuildGuard() {
  const [stale, setStale] = React.useState(false)
  const firstId = React.useRef<string | null>(null)
  const lastCheck = React.useRef(0)

  const check = React.useCallback(async () => {
    try {
      const res = await fetch("/api/build-id", { cache: "no-store" })
      if (!res.ok) return
      const data = await res.json()
      const id = String(data?.id || "")
      if (!id || id === "dev") return
      if (!firstId.current) {
        firstId.current = id
        return
      }
      if (id !== firstId.current) setStale(true)
    } catch {}
  }, [])

  React.useEffect(() => {
    check()
    const onWake = () => {
      const now = Date.now()
      if (now - lastCheck.current < 20000) return
      lastCheck.current = now
      check()
    }
    window.addEventListener("focus", onWake)
    document.addEventListener("visibilitychange", onWake)
    return () => {
      window.removeEventListener("focus", onWake)
      document.removeEventListener("visibilitychange", onWake)
    }
  }, [check])

  if (!stale) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-[120] p-3 sm:p-4">
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-500/50 bg-amber-50 dark:bg-amber-950/80 backdrop-blur p-4 flex flex-col sm:flex-row items-center gap-3 shadow-2xl">
        <p className="text-sm font-bold text-center sm:text-start flex-1">
          تم تحديث المنصة. حدّث الصفحة قبل أن تكمل، وإلا هيفشل الرفع.
          <span className="block text-xs font-normal text-foreground/70 mt-1">
            The platform was updated. Reload this page before you continue.
          </span>
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-bold whitespace-nowrap flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> تحديث الصفحة
        </button>
      </div>
    </div>
  )
}
