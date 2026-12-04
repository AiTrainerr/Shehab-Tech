"use client"

import * as React from "react"
import { assignMissingSpeakerCodes } from "@/app/actions/speaker-codes"

export function AssignCodesPanel({ projectId }: { projectId: string }) {
  const [start, setStart] = React.useState("2006")
  const [busy, setBusy] = React.useState(false)
  const [result, setResult] = React.useState<any>(null)

  const run = async (dry: boolean) => {
    const n = parseInt(start, 10)
    if (!dry && !confirm("Assign these codes now? Existing codes are never changed.")) return
    setBusy(true)
    const res = await assignMissingSpeakerCodes(projectId, n, dry)
    setResult(res)
    setBusy(false)
  }

  return (
    <div className="p-4 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/5 space-y-3" dir="ltr">
      <p className="text-xs font-bold">Assign speaker codes to applicants who have none (random order, unique, existing codes untouched)</p>
      <div className="flex gap-2 items-center">
        <input value={start} onChange={e => setStart(e.target.value)} inputMode="numeric" className="px-3 py-2 w-28 rounded-lg bg-background border border-border text-sm font-mono" />
        <button type="button" disabled={busy} onClick={() => run(true)} className="px-3 py-2 text-xs font-bold border border-border rounded-lg">Preview only</button>
        <button type="button" disabled={busy || !result?.success || !result?.dryRun} onClick={() => run(false)} className="px-3 py-2 text-xs font-bold bg-amber-500 text-white rounded-lg disabled:opacity-40">Assign now</button>
      </div>
      {result && !result.success && <p className="text-xs text-red-500">{result.error}</p>}
      {result?.success && (
        <div className="text-xs space-y-1">
          <p className="font-bold">{result.dryRun ? "Preview (nothing saved)" : "Saved"}: {result.mapping.length} applicants get codes, {result.before.filter((r: any) => r.speakerCode).length} already have codes.</p>
          <pre id="assign-codes-json" className="max-h-48 overflow-auto bg-background p-2 rounded">{JSON.stringify({ before: result.before, mapping: result.mapping }, null, 1)}</pre>
        </div>
      )}
    </div>
  )
}
