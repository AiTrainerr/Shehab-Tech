"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Trash2 } from "lucide-react"
import { deleteFlaggedQuoteRequests, deleteQuoteRequest } from "@/app/actions/quote-requests"

export function DeleteQuoteButton({ id, company }: { id: string; company: string }) {
  const router = useRouter()
  const [busy, setBusy] = React.useState(false)

  const onClick = async () => {
    if (!confirm(`Delete the quote request from "${company}"? This cannot be undone.`)) return
    setBusy(true)
    try {
      const result = await deleteQuoteRequest(id)
      if (!result.success) alert(result.error || "Could not delete this request.")
      else router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold transition-colors disabled:opacity-50"
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Delete
    </button>
  )
}

export function DeleteFlaggedButton({ count }: { count: number }) {
  const router = useRouter()
  const [busy, setBusy] = React.useState(false)

  const onClick = async () => {
    if (!confirm(`Delete all ${count} suspicious requests? This cannot be undone.`)) return
    setBusy(true)
    try {
      const result = await deleteFlaggedQuoteRequests()
      if (!result.success) alert(result.error || "Could not delete the flagged requests.")
      else router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold transition-colors disabled:opacity-50"
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
      Delete all suspicious ({count})
    </button>
  )
}
