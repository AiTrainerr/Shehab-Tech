"use client"

import * as React from "react"
import { CheckCircle2, AlertTriangle, ExternalLink, Loader2, Link2, RefreshCw } from "lucide-react"

type Status = {
  configured: boolean
  missing: string[]
  connected: boolean
  email?: string
  connectedAt?: string
  parentFolderId?: string
}

// Shows whether Google Drive is connected and offers the one-time Connect / Reconnect.
export function DriveConnectionPanel() {
  const [status, setStatus] = React.useState<Status | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [banner, setBanner] = React.useState<{ kind: "ok" | "error"; text: string } | null>(null)

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/drive/status", { cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : `Could not read the Drive status (HTTP ${res.status}).`)
        return
      }
      setStatus(data as Status)
    } catch {
      setError("Could not reach the server to read the Drive status.")
    }
  }, [])

  React.useEffect(() => {
    load()
    const params = new URLSearchParams(window.location.search)
    const result = params.get("drive")
    if (result === "connected") {
      setBanner({ kind: "ok", text: "Google Drive connected. Recordings can now be uploaded from the review page or the applications list." })
      window.history.replaceState({}, "", window.location.pathname)
    } else if (result === "error") {
      setBanner({ kind: "error", text: params.get("reason") || "The Google Drive connection did not complete." })
      window.history.replaceState({}, "", window.location.pathname)
    }
  }, [load])

  const staleDays = React.useMemo(() => {
    if (!status?.connectedAt) return null
    const ms = Date.now() - new Date(status.connectedAt).getTime()
    if (!Number.isFinite(ms) || ms < 0) return null
    return Math.floor(ms / 86_400_000)
  }, [status?.connectedAt])

  return (
    <div className="glass p-5 rounded-2xl border border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Link2 className="w-4 h-4" /> Google Drive export
          </h3>
          <p className="text-sm text-foreground/60">
            Sends finished recordings to Drive, one folder per speaker, using the same file names as the ZIP and the Excel sheet.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {status?.connected ? (
            <a
              href="/api/drive/connect"
              className="flex items-center gap-2 px-4 py-2 bg-card border border-border hover:border-primary/50 text-foreground font-bold rounded-xl transition-all text-sm"
            >
              <RefreshCw className="w-4 h-4" /> Reconnect Drive
            </a>
          ) : (
            <a
              href={status?.configured === false ? undefined : "/api/drive/connect"}
              className={`flex items-center gap-2 px-4 py-2 font-bold rounded-xl transition-all text-sm ${
                status?.configured === false
                  ? "bg-card border border-border text-foreground/40 cursor-not-allowed"
                  : "bg-indigo-500 hover:bg-indigo-600 text-white"
              }`}
              aria-disabled={status?.configured === false}
            >
              <Link2 className="w-4 h-4" /> Connect Drive
            </a>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-2 text-sm">
        {!status && !error && (
          <p className="flex items-center gap-2 text-foreground/60">
            <Loader2 className="w-4 h-4 animate-spin" /> Checking the connection...
          </p>
        )}

        {error && (
          <p className="flex items-center gap-2 text-red-400">
            <AlertTriangle className="w-4 h-4" /> {error}
          </p>
        )}

        {status && status.configured === false && (
          <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3 text-yellow-500">
            <p className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Not configured yet</p>
            <p className="mt-1 text-foreground/70">
              Add these environment variables in Vercel, then redeploy: <span className="font-mono text-xs">{status.missing.join(", ")}</span>
            </p>
          </div>
        )}

        {status && status.configured && status.connected && (
          <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-3">
            <p className="font-bold text-green-500 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Connected{status.email ? ` as ${status.email}` : ""}
            </p>
            {status.connectedAt && (
              <p className="text-xs text-foreground/60 mt-1">Connected {new Date(status.connectedAt).toLocaleString()}</p>
            )}
            {staleDays !== null && staleDays >= 6 && (
              <p className="mt-1 text-xs text-yellow-500">
                This connection is {staleDays} days old. Google expires connections made by a test-mode app after 7 days,
                so reconnect before it expires.
              </p>
            )}
            {status.parentFolderId && (
              <a
                href={`https://drive.google.com/drive/folders/${status.parentFolderId}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Open the export folder <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {status && status.configured && !status.connected && (
          <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3 text-yellow-500">
            <p className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Not connected</p>
            <p className="mt-1 text-foreground/70">
              Click Connect Drive once and approve the Google permission screen. Until then the Upload to Drive buttons stay inactive.
            </p>
          </div>
        )}

        {banner && (
          <div
            className={`rounded-xl p-3 border ${
              banner.kind === "ok"
                ? "border-green-500/30 bg-green-500/10 text-green-500"
                : "border-red-500/30 bg-red-500/10 text-red-400"
            }`}
          >
            {banner.text}
          </div>
        )}
      </div>
    </div>
  )
}
