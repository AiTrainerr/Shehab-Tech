"use client"

import * as React from "react"
import { AlertTriangle, CheckCircle2, ExternalLink, FolderOpen, Loader2, Trash2 } from "lucide-react"
import {
  clearProjectDriveFolder,
  loadProjectDriveFolder,
  saveProjectDriveFolder,
} from "@/app/actions/project-drive-folder"
import type { DriveFolderEntry } from "@/lib/drive-folder"

// One Drive folder per project, used by the automatic upload. Stored in SystemSetting as a
// map of projectId -> folder, so it needs no database schema change.
export function ProjectDriveFolderPanel({ projectId }: { projectId: string }) {
  const [input, setInput] = React.useState("")
  const [entry, setEntry] = React.useState<DriveFolderEntry | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [saved, setSaved] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    loadProjectDriveFolder(projectId)
      .then((res) => {
        if (cancelled) return
        if (res.success) setEntry(res.entry || null)
        else setError(res.error || "تعذّر تحميل مجلد Drive")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [projectId])

  const save = async () => {
    setError(null)
    setSaved(false)
    setBusy(true)
    try {
      const res = await saveProjectDriveFolder(projectId, input)
      if (!res.success) {
        setError(res.error || "تعذّر حفظ المجلد")
        return
      }
      setEntry(res.entry || null)
      setInput("")
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!confirm("إزالة مجلد Drive من هذا المشروع؟")) return
    setError(null)
    setBusy(true)
    try {
      const res = await clearProjectDriveFolder(projectId)
      if (!res.success) {
        setError(res.error || "تعذّر حذف المجلد")
        return
      }
      setEntry(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 p-5 rounded-2xl bg-background border border-border">
      <div className="flex items-center gap-2">
        <FolderOpen className="w-4 h-4 text-primary" />
        <label className="text-sm font-semibold">مجلد Google Drive لهذا المشروع</label>
      </div>
      <p className="text-xs text-foreground/60">
        الصق رابط المجلد من Google Drive (أو الـ id فقط). الملفات المسجلة تُرفع تلقائياً إلى هذا المجلد.
      </p>

      {loading ? (
        <p className="text-xs text-foreground/50 flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> جاري التحميل...
        </p>
      ) : (
        <>
          {entry ? (
            <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-3 space-y-1">
              <p className="text-xs font-bold text-green-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> مربوط بمجلد
              </p>
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-primary hover:underline inline-flex items-center gap-1 break-all"
                dir="ltr"
              >
                {entry.url} <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <p className="text-[11px] text-foreground/50 font-mono break-all" dir="ltr">
                id: {entry.id}
              </p>
              {entry.updatedAt && (
                <p className="text-[11px] text-foreground/40">
                  آخر تحديث: {new Date(entry.updatedAt).toLocaleString()}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-foreground/50">لا يوجد مجلد مربوط بهذا المشروع بعد.</p>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              dir="ltr"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-card border border-border focus:border-primary outline-none text-sm font-mono"
            />
            <button
              type="button"
              onClick={save}
              disabled={busy || !input.trim()}
              className="px-4 py-2.5 rounded-xl bg-primary text-white font-bold text-sm disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {entry ? "تحديث المجلد" : "حفظ المجلد"}
            </button>
            {entry && (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="px-4 py-2.5 rounded-xl border border-red-500/30 text-red-500 font-bold text-sm hover:bg-red-500/10 disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" /> إزالة
              </button>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {error}
            </p>
          )}
          {saved && (
            <p className="text-xs text-green-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> تم الحفظ
            </p>
          )}
        </>
      )}
    </div>
  )
}
