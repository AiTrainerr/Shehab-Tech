"use client"

import * as React from "react"

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string
      reset: (id?: string) => void
    }
  }
}

// Cloudflare Turnstile. Renders nothing at all unless NEXT_PUBLIC_TURNSTILE_SITE_KEY
// is set, so login and registration keep working exactly as before until the keys exist.
// The secret key never reaches this app: it is configured in the Supabase dashboard.
export function TurnstileWidget() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const boxRef = React.useRef<HTMLDivElement>(null)
  const [token, setToken] = React.useState("")
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    if (!siteKey) return
    let cancelled = false

    const render = () => {
      if (cancelled || !boxRef.current || !window.turnstile) return
      window.turnstile.render(boxRef.current, {
        sitekey: siteKey,
        callback: (t: string) => setToken(t),
        "expired-callback": () => setToken(""),
        "error-callback": () => setFailed(true),
      })
    }

    if (window.turnstile) {
      render()
    } else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile="1"]')
      const script = existing || document.createElement("script")
      if (!existing) {
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        script.async = true
        script.defer = true
        script.dataset.turnstile = "1"
        document.head.appendChild(script)
      }
      script.addEventListener("load", render)
      return () => {
        cancelled = true
        script.removeEventListener("load", render)
      }
    }

    return () => {
      cancelled = true
    }
  }, [siteKey])

  if (!siteKey) return null

  return (
    <div className="space-y-1">
      <div ref={boxRef} />
      <input type="hidden" name="captchaToken" value={token} />
      {failed && (
        <p className="text-xs text-red-500">
          تعذّر تحميل التحقق، حدّث الصفحة وحاول تاني. / Verification failed to load, reload the page.
        </p>
      )}
    </div>
  )
}
