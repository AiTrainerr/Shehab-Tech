"use client"

import * as React from "react"
import { UploadCloud, Loader2, CheckCircle2, XCircle, AlertTriangle, Copy, ExternalLink } from "lucide-react"

export type DriveExportTarget = { projectId: string; userId: string }

type PlannedFile = { order: number; name: string; size: number }
type SkippedFile = { name: string; reason: string }
type SpeakerPlan = {
  userId: string
  speakerCode: string
  folder: string
  folderId: string
  folderUrl: string
  total: number
  pending: number
  already: number
  skipped: number
  files: PlannedFile[]
  skippedFiles: SkippedFile[]
}

type Failure = { folder: string; name: string; error: string }

async function postJson(url: string, payload: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = typeof data?.error === "string" ? data.error : `Request failed (HTTP ${res.status})`
    const err = new Error(error) as Error & { notConfigured?: boolean }
    err.notConfigured = !!data?.notConfigured
    throw err
  }
  return data
}

/**
 * "Upload to Drive" button with a visible progress panel.
 *
 * The heavy lifting stays on the server: this component asks for a plan (which folders
 * and files are missing), then sends one small request per file and reports the result.
 * That keeps every request far below the serverless time limit, and lets the admin see
 * progress, retries and a list of anything that was skipped.
 */
export function DriveExportButton({
  targets,
  label,
  className,
}: {
  targets: DriveExportTarget[]
  label?: string
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [phase, setPhase] = React.useState<"idle" | "planning" | "uploading" | "done" | "error">("idle")
  const [fatal, setFatal] = React.useState<string | null>(null)
  const [needsConnect, setNeedsConnect] = React.useState(false)
  const [total, setTotal] = React.useState(0)
  const [doneCount, setDoneCount] = React.useState(0)
  const [uploaded, setUploaded] = React.useState(0)
  const [already, setAlready] = React.useState(0)
  const [current, setCurrent] = React.useState("")
  const [failures, setFailures] = React.useState<Failure[]>([])
  const [skips, setSkips] = React.useState<{ folder: string; name: string; reason: string }[]>([])
  const [folders, setFolders] = React.useState<{ folder: string; url: string }[]>([])
  const [copied, setCopied] = React.useState(false)

  const reset = () => {
    setPhase("idle")
    setFatal(null)
    setTotal(0)
    setDoneCount(0)
    setUploaded(0)
    setAlready(0)
    setCurrent("")
    setFailures([])
    setSkips([])
    setFolders([])
    setCopied(false)
  }

  const run = async () => {
    if (targets.length === 0) return
    reset()
    setOpen(true)
    setPhase("planning")
    try {
      // Group the selection by project: the plan endpoint works one project at a time.
      const byProject = new Map<string, string[]>()
      for (const t of targets) {
        if (!byProject.has(t.projectId)) byProject.set(t.projectId, [])
        byProject.get(t.projectId)!.push(t.userId)
      }

      const planned: { projectId: string; plan: SpeakerPlan }[] = []
      for (const [projectId, userIds] of byProject) {
        const data = await postJson("/api/drive/export", { projectId, userIds })
        for (const plan of data.speakers as SpeakerPlan[]) planned.push({ projectId, plan })
      }
      const plans = planned.map((p) => p.plan)

      const plannedTotal = plans.reduce((sum, p) => sum + p.pending, 0)
      const plannedAlready = plans.reduce((sum, p) => sum + p.already, 0)
      const plannedSkips = plans.flatMap((p) =>
        p.skippedFiles.map((s) => ({ folder: p.folder || "(no folder)", name: s.name, reason: s.reason }))
      )
      setTotal(plannedTotal)
      setAlready(plannedAlready)
      setSkips(plannedSkips)
      setFolders(plans.filter((p) => p.folderUrl).map((p) => ({ folder: p.folder, url: p.folderUrl })))
      setPhase("uploading")

      let finished = 0
      let uploadedCount = 0
      const failed: Failure[] = []

      for (const { projectId, plan } of planned) {
        if (!plan.folderId || plan.files.length === 0) continue
        const queue = [...plan.files]
        const worker = async () => {
          for (;;) {
            const file = queue.shift()
            if (!file) return
            setCurrent(`${plan.folder} / ${file.name}`)
            try {
              const result = await postJson("/api/drive/export/file", {
                projectId,
                userId: plan.userId,
                order: file.order,
                folderId: plan.folderId,
                name: file.name,
              })
              if (result.status === "uploaded") uploadedCount++
              else if (result.status === "skipped") {
                setSkips((prev) => [...prev, { folder: plan.folder, name: file.name, reason: result.reason || "Skipped" }])
              } else {
                failed.push({ folder: plan.folder, name: file.name, error: result.error || "Upload failed" })
              }
            } catch (e: any) {
              failed.push({ folder: plan.folder, name: file.name, error: e?.message || "Upload failed" })
            }
            finished++
            setDoneCount(finished)
            setUploaded(uploadedCount)
            setFailures([...failed])
          }
        }
        // Two files in flight: enough to hide latency, small enough to stay gentle on
        // both Cloudinary and Google, and each request is a single recording.
        await Promise.all([worker(), worker()])
      }

      setCurrent("")
      setPhase("done")
    } catch (e: any) {
      setFatal(e?.message || "The export failed.")
      setNeedsConnect(!!e?.notConnected || !!e?.notConfigured)
      setPhase("error")
    }
  }

  const report = React.useMemo(() => {
    const lines: string[] = []
    lines.push(`Drive export report`)
    lines.push(`Speakers: ${folders.length}`)
    lines.push(`Uploaded: ${uploaded}`)
    lines.push(`Already in Drive: ${already}`)
    lines.push(`Skipped: ${skips.length}`)
    lines.push(`Failed: ${failures.length}`)
    if (folders.length) {
      lines.push("")
      lines.push("Folders:")
      folders.forEach((f) => lines.push(`- ${f.folder}: ${f.url}`))
    }
    if (skips.length) {
      lines.push("")
      lines.push("Skipped files:")
      skips.forEach((s) => lines.push(`- ${s.folder} / ${s.name}: ${s.reason}`))
    }
    if (failures.length) {
      lines.push("")
      lines.push("Failed files:")
      failures.forEach((f) => lines.push(`- ${f.folder} / ${f.name}: ${f.error}`))
    }
    return lines.join("\n")
  }, [folders, uploaded, already, skips, failures])

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0
  const busy = phase === "planning" || phase === "uploading"

  return (
    <>
      <button
        type="button"
        onClick={run}
        disabled={targets.length === 0 || busy}
        className={
          className ||
          "flex items-center gap-2 px-5 py-2.5 bg-card border border-border hover:border-primary/50 text-foreground font-bold rounded-xl transition-all text-sm disabled:opacity-50"
        }
        title={targets.length === 0 ? "Select at least one applicant" : "Send these recordings to Google Drive"}
      >
        <UploadCloud className="w-4 h-4" /> {label || "Upload to Drive"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto glass rounded-2xl border border-border p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg font-black text-foreground">Upload to Google Drive</h3>
                <p className="text-sm text-foreground/60">
                  {phase === "planning" && "Preparing folders and checking what is already uploaded..."}
                  {phase === "uploading" && `Uploading ${doneCount} of ${total} files`}
                  {phase === "done" && "Finished."}
                  {phase === "error" && "Stopped."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!busy) setOpen(false)
                }}
                disabled={busy}
                className="px-3 py-1.5 text-sm font-bold rounded-lg border border-border hover:border-primary/50 disabled:opacity-40"
              >
                Close
              </button>
            </div>

            {phase !== "idle" && phase !== "error" && (
              <div className="mb-4">
                <div className="h-2 w-full rounded-full bg-border overflow-hidden">
                  <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2 flex items-center gap-4 text-xs text-foreground/60">
                  <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /> {uploaded} uploaded</span>
                  <span className="flex items-center gap-1"><XCircle className="w-3.5 h-3.5 text-red-500" /> {failures.length} failed</span>
                  <span className="flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-yellow-500" /> {skips.length} skipped</span>
                  {already > 0 && <span>{already} already in Drive</span>}
                </div>
                {current && <p className="mt-2 text-xs text-foreground/50 truncate">{current}</p>}
              </div>
            )}

            {phase === "error" && (
              <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400 flex gap-2">
                <XCircle className="w-4 h-4 mt-0.5 shrink-0" /> <span>{fatal}</span>
              </div>
            )}

            {phase === "error" && needsConnect && (
              <a
                href="/admin/storage"
                className="mb-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-bold"
              >
                Open Storage settings
              </a>
            )}

            {folders.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground/40 mb-2">Drive folders</p>
                <ul className="space-y-1">
                  {folders.map((f) => (
                    <li key={f.url} className="text-sm flex items-center gap-2">
                      <a href={f.url} target="_blank" rel="noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">
                        {f.folder} <ExternalLink className="w-3 h-3" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {skips.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-bold uppercase tracking-wide text-yellow-500/80 mb-2">Skipped ({skips.length})</p>
                <ul className="max-h-40 overflow-y-auto space-y-1 text-xs text-foreground/60">
                  {skips.map((s, i) => (
                    <li key={`${s.folder}-${s.name}-${i}`}>
                      <span className="font-semibold text-foreground/80">{s.name}</span> ({s.folder}): {s.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {failures.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-bold uppercase tracking-wide text-red-400 mb-2">Failed ({failures.length})</p>
                <ul className="max-h-40 overflow-y-auto space-y-1 text-xs text-foreground/60">
                  {failures.map((f, i) => (
                    <li key={`${f.folder}-${f.name}-${i}`}>
                      <span className="font-semibold text-foreground/80">{f.name}</span> ({f.folder}): {f.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(phase === "done" || phase === "error") && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyReport}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-card border border-border hover:border-primary/50 text-sm font-bold"
                >
                  <Copy className="w-4 h-4" /> {copied ? "Copied" : "Copy report"}
                </button>
                {phase === "done" && failures.length > 0 && (
                  <button
                    type="button"
                    onClick={run}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold"
                  >
                    <Loader2 className="w-4 h-4" /> Retry failed
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
