import * as React from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { QcReviewPanel } from "@/components/qc-review-panel"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 20

export default async function AdminQcPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams
  const pageNum = Math.max(1, parseInt(sp?.page || "1", 10) || 1)
  const cookieStore = await cookies()
  const userId = cookieStore.get("userId")?.value
  if (!userId) redirect("/login")

  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, assignedProjects: { select: { id: true } }, canReviewQC: true, moderatorType: true, teamLeaderId: true }
  })

  if (currentUser?.role === "MODERATOR" && !currentUser.canReviewQC) {
    redirect("/admin")
  }

  const whereClause: any = { status: "PENDING" }
  if (currentUser?.role === "MODERATOR") {
    const assignedIds = currentUser.assignedProjects?.map(p => p.id) || []
    whereClause.sentence = {
      projectId: assignedIds.length > 0 ? { in: assignedIds } : "none"
    }
    
    if (currentUser.moderatorType === "OUTSOURCED") {
      whereClause.user = { teamLeaderId: currentUser.id }
    } else if (currentUser.moderatorType === "QA") {
      whereClause.user = { teamLeaderId: currentUser.teamLeaderId }
    } else {
      whereClause.user = { teamLeaderId: null }
    }
  }

  const pendingRecordings = await prisma.voiceRecording.findMany({
    where: whereClause,
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
      sentence: {
        select: {
          text: true,
          project: { select: { title: true } }
        }
      }
    },
    orderBy: { createdAt: "asc" },
    take: PAGE_SIZE,
    skip: (pageNum - 1) * PAGE_SIZE
  })
  const totalPending = await prisma.voiceRecording.count({ where: whereClause })

  return (
    <div className="flex min-h-screen bg-background p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto w-full">
        <div className="mb-8">
          <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-foreground/60 hover:text-primary transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" /> Back to Overview
          </Link>
          <h1 className="text-3xl font-black text-foreground">Quality Control Panel</h1>
          <p className="text-foreground/70">Verify recorded sentence audio criteria, review constraints, and manage freelancer submissions.</p>
        </div>

        {totalPending > PAGE_SIZE && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-card border border-border rounded-2xl px-4 py-3">
            <span className="text-sm font-semibold text-foreground/60">
              Showing {(pageNum - 1) * PAGE_SIZE + 1}-{Math.min(pageNum * PAGE_SIZE, totalPending)} of {totalPending} pending recordings
            </span>
            <div className="flex items-center gap-2">
              {pageNum > 1 ? (
                <Link href={`/admin/qc?page=${pageNum - 1}`} className="px-3 py-1.5 rounded-lg border border-border font-bold text-sm hover:bg-foreground/5">Previous</Link>
              ) : (
                <span className="px-3 py-1.5 rounded-lg border border-border font-bold text-sm opacity-40">Previous</span>
              )}
              <span className="text-sm font-bold">Page {pageNum} of {Math.max(1, Math.ceil(totalPending / PAGE_SIZE))}</span>
              {pageNum * PAGE_SIZE < totalPending ? (
                <Link href={`/admin/qc?page=${pageNum + 1}`} className="px-3 py-1.5 rounded-lg border border-border font-bold text-sm hover:bg-foreground/5">Next</Link>
              ) : (
                <span className="px-3 py-1.5 rounded-lg border border-border font-bold text-sm opacity-40">Next</span>
              )}
            </div>
          </div>
        )}
        <QcReviewPanel initialRecordings={pendingRecordings} />
      </div>
    </div>
  )
}
