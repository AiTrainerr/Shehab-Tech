import * as React from "react"
import { prisma } from "@/lib/prisma"
import { ensureQuoteRequestTable } from "@/lib/ensure-quote-table"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Inbox, Mail, Calendar, Building2, Globe2, Layers, ShieldAlert } from "lucide-react"
import { DeleteFlaggedButton, DeleteQuoteButton } from "@/components/quote-request-actions"

export const dynamic = "force-dynamic"

type Filter = "all" | "clean" | "suspicious"

export default async function AdminQuoteRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const cookieStore = await cookies()
  const userId = cookieStore.get("userId")?.value
  if (!userId) redirect("/login")

  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })
  if (!currentUser || !["ADMIN", "SUPER_ADMIN"].includes(currentUser.role)) {
    redirect("/admin")
  }

  const { filter: rawFilter } = await searchParams
  const filter: Filter = rawFilter === "clean" || rawFilter === "suspicious" ? rawFilter : "all"
  const where = filter === "clean" ? { flagged: false } : filter === "suspicious" ? { flagged: true } : {}

  let requests: any[] = []
  let flaggedCount = 0
  let totalCount = 0
  let tableMissing = false
  try {
    // Creates and upgrades the table on first use (idempotent), so the list works even
    // before anyone has submitted the public form.
    await ensureQuoteRequestTable()
    ;[requests, flaggedCount, totalCount] = await Promise.all([
      prisma.quoteRequest.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }),
      prisma.quoteRequest.count({ where: { flagged: true } }),
      prisma.quoteRequest.count(),
    ])
  } catch (e: any) {
    tableMissing = true
    console.error("quote requests query failed:", e?.message || e)
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 text-primary rounded-xl"><Inbox className="w-6 h-6" /></div>
        <div>
          <h1 className="text-2xl font-black text-foreground">Quote Requests</h1>
          <p className="text-sm text-foreground/60">
            Requests submitted from the landing page form. {totalCount > 0 && `${totalCount} total`}
            {flaggedCount > 0 && `, ${flaggedCount} flagged as suspicious`}
          </p>
        </div>
      </div>

      {tableMissing && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-sm text-foreground/80">
          The quote request table could not be created or read. Check the database connection and that the
          application role is allowed to create tables, then reload this page.
        </div>
      )}

      {!tableMissing && (
        <div className="flex flex-wrap items-center gap-2">
          {([
            { key: "all", label: "All" },
            { key: "clean", label: "Hide suspicious" },
            { key: "suspicious", label: `Suspicious (${flaggedCount})` },
          ] as { key: Filter; label: string }[]).map((option) => (
            <a
              key={option.key}
              href={option.key === "all" ? "/admin/quote-requests" : `/admin/quote-requests?filter=${option.key}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                filter === option.key
                  ? "bg-primary text-white border-primary"
                  : "bg-card border-border text-foreground/70 hover:border-primary/50"
              }`}
            >
              {option.label}
            </a>
          ))}
          {flaggedCount > 0 && <DeleteFlaggedButton count={flaggedCount} />}
        </div>
      )}

      {!tableMissing && requests.length === 0 && (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-foreground/50">
          <Inbox className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm font-semibold">No quote requests yet</p>
        </div>
      )}

      <div className="space-y-3">
        {requests.map((r) => (
          <div key={r.id} className="bg-card border border-border rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="font-bold text-foreground flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-primary" /> {r.company}
                </p>
                <a href={`mailto:${r.email}`} className="text-sm text-primary hover:underline flex items-center gap-2" dir="ltr">
                  <Mail className="w-3.5 h-3.5" /> {r.email}
                </a>
              </div>
              <div className="text-end space-y-1">
                {r.flagged && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-full bg-red-500/10 text-red-500"
                    title={r.flagReason || "Flagged as suspicious"}
                  >
                    <ShieldAlert className="w-3 h-3" /> Suspicious
                  </span>
                )}
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-full bg-primary/10 text-primary">{r.status}</span>
                <p className="text-[11px] text-foreground/50 flex items-center gap-1.5 justify-end">
                  <Calendar className="w-3 h-3" /> {new Date(r.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-foreground/45 font-bold flex items-center gap-1"><Globe2 className="w-3 h-3" /> Languages</p>
                <p className="text-foreground/80">{r.languages}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-foreground/45 font-bold flex items-center gap-1"><Layers className="w-3 h-3" /> Data type</p>
                <p className="text-foreground/80">{r.dataType}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-foreground/45 font-bold">Volume / deadline</p>
                <p className="text-foreground/80">{[r.volume, r.deadline].filter(Boolean).join(" · ") || "—"}</p>
              </div>
            </div>

            {r.notes && (
              <div>
                <p className="text-[11px] uppercase tracking-wider text-foreground/45 font-bold">Notes</p>
                <p className="text-sm text-foreground/75 whitespace-pre-wrap">{r.notes}</p>
              </div>
            )}

            {r.flagged && r.flagReason && (
              <p className="text-xs text-red-500/90 bg-red-500/5 border border-red-500/20 rounded-lg px-3 py-2">
                {r.flagReason}
              </p>
            )}

            <div className="flex items-center justify-end">
              <DeleteQuoteButton id={r.id} company={r.company} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
