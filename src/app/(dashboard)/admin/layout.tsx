import * as React from "react"
import { prisma } from "@/lib/prisma"
import { getAdminContext } from "@/lib/current-user"
import { AdminSidebar } from "@/components/admin-sidebar"
import { StaleBuildGuard } from "@/components/stale-build-guard"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const userId = cookieStore.get("userId")?.value
  if (!userId) redirect("/login")

  // These two are independent, so they run together instead of one after the other.
  const [currentUser, pendingVerifications] = await Promise.all([
    getAdminContext(userId),
    prisma.user.count({ where: { verificationStatus: "PENDING" } }),
  ])

  if (!currentUser) {
    redirect("/api/auth/logout?reason=deleted")
  }

  if (!["ADMIN", "SUPER_ADMIN", "MODERATOR"].includes(currentUser.role)) {
    redirect("/member")
  }

  if (currentUser.role === "MODERATOR" && !currentUser.isApproved) {
    redirect("/api/auth/logout?reason=deleted")
  }

  return (
    <div className="flex bg-background min-h-screen">
      <AdminSidebar 
        pendingVerifications={pendingVerifications} 
        userRole={currentUser.role}
        canReviewQC={currentUser.canReviewQC}
        canApproveApplications={currentUser.canApproveApplications}
        moderatorType={currentUser.moderatorType ?? undefined}
      />
      <div className="flex-1 w-full lg:pl-64 overflow-x-hidden pb-20 lg:pb-0">
        <StaleBuildGuard />
        {children}
      </div>
    </div>
  )
}
