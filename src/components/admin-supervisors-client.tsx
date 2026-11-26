"use client"

import * as React from "react"
import Link from "next/link"
import { Shield, MessageSquare, Mic2, XCircle, X, Check, Clock, AlertCircle, Plus } from "lucide-react"
import { updateModeratorPermissions, removeSupervisorProject, assignModeratorProject } from "@/app/actions/users"
import { approveProjectReviewRequest, rejectProjectReviewRequest } from "@/app/actions/permissions"
import { useRouter } from "next/navigation"

interface Project {
  id: string
  title: string
}

export interface ReviewRequest {
  id: string
  userId: string
  projectId: string
  status: string
  createdAt: Date | string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  project: {
    id: string
    title: string
  }
}

interface Supervisor {
  id: string
  firstName: string
  lastName: string
  email: string
  isApproved: boolean
  assignedProjects: { id: string }[]
  canReviewQC: boolean
  canApproveApplications: boolean
  moderatorType: "INTERNAL" | "OUTSOURCED"
  reviewedCount: number
  _count: {
    comments: number
    teamMembers: number
  }
}

export function AdminSupervisorsClient({ 
  supervisors, 
  projects,
  pendingRequests = []
}: { 
  supervisors: Supervisor[]
  projects: Project[] 
  pendingRequests?: ReviewRequest[]
}) {
  const router = useRouter()
  const [loadingId, setLoadingId] = React.useState<string | null>(null)

  const handleRevoke = async (id: string) => {
    if (!confirm("Are you sure you want to completely remove supervisor permissions for this user and return them to standard Member status?")) return
    
    setLoadingId(id)
    const res = await updateModeratorPermissions(id, {
      role: "MEMBER",
      revokeAllProjects: true,
      canReviewQC: false,
      canApproveApplications: false,
      isApproved: false
    })
    
    if (res.success) {
      router.refresh()
    } else {
      alert(res.error)
    }
    setLoadingId(null)
  }

  const handleApproveRequest = async (requestId: string) => {
    setLoadingId(`req-approve-${requestId}`)
    try {
      const res = await approveProjectReviewRequest(requestId)
      if (res.success) {
        router.refresh()
      } else {
        alert(res.error || "Failed to approve request")
      }
    } catch (e: any) {
      alert(e?.message || "Error approving request")
    } finally {
      setLoadingId(null)
    }
  }

  const handleRejectRequest = async (requestId: string) => {
    if (!confirm("هل أنت متأكد من رفض طلب مراجعة هذا المشروع؟")) return
    setLoadingId(`req-reject-${requestId}`)
    try {
      const res = await rejectProjectReviewRequest(requestId)
      if (res.success) {
        router.refresh()
      } else {
        alert(res.error || "Failed to reject request")
      }
    } catch (e: any) {
      alert(e?.message || "Error rejecting request")
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="glass p-6 rounded-2xl border border-border h-full max-h-[600px] overflow-y-auto">
      {/* Pending Review Requests */}
      {pendingRequests.length > 0 && (
        <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500 animate-pulse" />
              <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                طلبات مراجعة المشاريع المعلقة ({pendingRequests.length})
              </h3>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-500/20 text-amber-700 dark:text-amber-300 rounded-full">
              تتطلب اعتمادك
            </span>
          </div>

          <div className="space-y-2">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="p-3 bg-background border border-border rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-foreground">
                      {req.user.firstName} {req.user.lastName}
                    </span>
                    <span className="text-[11px] text-foreground/60 font-mono">
                      ({req.user.email})
                    </span>
                  </div>
                  <div className="text-xs text-primary font-semibold mt-0.5">
                    المشروع: {req.project.title}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleApproveRequest(req.id)}
                    disabled={loadingId === `req-approve-${req.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>موافقة واعتماد</span>
                  </button>
                  <button
                    onClick={() => handleRejectRequest(req.id)}
                    disabled={loadingId === `req-reject-${req.id}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>رفض</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-bold">Current Supervisors</h2>
        <Link href="/admin/users" className="text-sm font-semibold text-primary hover:underline">Manage All</Link>
      </div>
      
      <div className="space-y-4">
        {supervisors.length === 0 ? (
          <div className="text-center py-8 text-foreground/40">
            <Shield className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-semibold">No supervisors found</p>
          </div>
        ) : (
          supervisors.map((mod) => {
            return (
              <div key={mod.id} className="p-4 bg-background rounded-xl border border-border flex flex-col gap-3 group relative">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-sm">{mod.firstName} {mod.lastName}</h4>
                    <p className="text-xs text-foreground/60">{mod.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                      mod.isApproved ? "bg-green-500/10 text-green-500" : "bg-yellow-500/10 text-yellow-500"
                    }`}>
                      {mod.isApproved ? "Active" : "Pending"}
                    </span>
                    <button
                      onClick={() => handleRevoke(mod.id)}
                      disabled={loadingId === mod.id}
                      className="p-1 rounded-md text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                      title="Revoke Supervisor Role"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mt-1">
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-primary/10 text-primary rounded-lg text-xs font-bold" title="Total Sentences Reviewed">
                    <Mic2 className="w-3.5 h-3.5" />
                    <span>{mod.reviewedCount || 0} Reviewed</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-foreground/5 rounded-lg text-xs font-bold text-foreground/70" title="Total Comments Made">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{mod._count.comments || 0} Comments</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-blue-500/10 text-blue-500 rounded-lg text-xs font-bold" title="Team Members">
                    <Shield className="w-3.5 h-3.5" />
                    <span>{mod._count.teamMembers || 0} Team Members</span>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-border/50 flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-foreground/50">Type:</span>
                    <button
                      onClick={async () => {
                        setLoadingId(`role-type-${mod.id}`)
                        const newType = mod.moderatorType === "INTERNAL" ? "OUTSOURCED" : "INTERNAL"
                        const res = await updateModeratorPermissions(mod.id, { moderatorType: newType })
                        if (res.success) router.refresh()
                        else alert(res.error)
                        setLoadingId(null)
                      }}
                      disabled={loadingId === `role-type-${mod.id}`}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50 ${
                        mod.moderatorType === "INTERNAL"
                          ? "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20"
                          : "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"
                      }`}
                    >
                      {mod.moderatorType === "INTERNAL" ? "Platform Admin" : "Team Leader"}
                    </button>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-foreground/50">Team Leader (QC):</span>
                    <button
                      onClick={async () => {
                        setLoadingId(`role-qc-${mod.id}`)
                        const res = await updateModeratorPermissions(mod.id, { canReviewQC: !mod.canReviewQC })
                        if (res.success) router.refresh()
                        else alert(res.error)
                        setLoadingId(null)
                      }}
                      disabled={loadingId === `role-qc-${mod.id}`}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50 ${
                        mod.canReviewQC
                          ? "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20"
                          : "bg-foreground/5 text-foreground/50 hover:bg-foreground/10"
                      }`}
                    >
                      {mod.canReviewQC ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-foreground/50">Admin (Applicants):</span>
                    <button
                      onClick={async () => {
                        setLoadingId(`role-app-${mod.id}`)
                        const res = await updateModeratorPermissions(mod.id, { canApproveApplications: !mod.canApproveApplications })
                        if (res.success) router.refresh()
                        else alert(res.error)
                        setLoadingId(null)
                      }}
                      disabled={loadingId === `role-app-${mod.id}`}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50 ${
                        mod.canApproveApplications
                          ? "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20"
                          : "bg-foreground/5 text-foreground/50 hover:bg-foreground/10"
                      }`}
                    >
                      {mod.canApproveApplications ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-border/50 flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-foreground/50">Assigned Projects:</span>
                    <select
                      className="text-[10px] bg-background border border-border rounded px-1.5 py-0.5 text-foreground/80 outline-none hover:border-primary cursor-pointer"
                      defaultValue=""
                      disabled={loadingId?.startsWith(`add-proj-${mod.id}`)}
                      onChange={async (e) => {
                        const projId = e.target.value;
                        if (!projId) return;
                        setLoadingId(`add-proj-${mod.id}-${projId}`);
                        const res = await assignModeratorProject(mod.id, projId);
                        if (res.success) router.refresh();
                        else alert(res.error);
                        setLoadingId(null);
                        e.target.value = "";
                      }}
                    >
                      <option value="" disabled>+ إضافة مشروع للمراجع</option>
                      {projects
                        .filter(p => !mod.assignedProjects.some(ap => ap.id === p.id))
                        .map(p => (
                          <option key={p.id} value={p.id}>+ {p.title}</option>
                        ))
                      }
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {mod.assignedProjects.length === 0 ? (
                      <span className="text-xs font-bold text-foreground/50">None</span>
                    ) : (
                      mod.assignedProjects.map(ap => {
                        const project = projects.find(p => p.id === ap.id)
                        return (
                          <div key={ap.id} className="flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded text-[10px] font-bold">
                            <span className="truncate max-w-[120px]" title={project?.title || "Unknown"}>
                              {project?.title || "Unknown"}
                            </span>
                            <button
                              onClick={async () => {
                                if (!confirm("Remove this project from supervisor?")) return;
                                setLoadingId(`remove-${mod.id}-${ap.id}`);
                                const res = await removeSupervisorProject(mod.id, ap.id);
                                if (res.success) router.refresh();
                                else alert(res.error);
                                setLoadingId(null);
                              }}
                              disabled={loadingId === `remove-${mod.id}-${ap.id}`}
                              className="p-0.5 hover:bg-primary/20 rounded-full transition-colors disabled:opacity-50 ml-1"
                              title="Remove Project"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
