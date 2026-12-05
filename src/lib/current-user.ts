import { cache } from "react"
import { prisma } from "@/lib/prisma"

// The signed-in user, looked up once per request and shared by the admin layout and
// the page it renders. Before this, the layout and every admin page each ran their own
// user lookup, which is one extra database round trip on every admin page.
export type AdminContext = {
  id: string
  role: string
  isApproved: boolean
  canReviewQC: boolean
  canApproveApplications: boolean
  moderatorType: string | null
  teamLeaderId: string | null
  assignedProjects: { id: string }[]
}

export const getAdminContext = cache(async (userId: string): Promise<AdminContext | null> => {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      isApproved: true,
      canReviewQC: true,
      canApproveApplications: true,
      moderatorType: true,
      teamLeaderId: true,
      assignedProjects: { select: { id: true } },
    },
  }) as Promise<AdminContext | null>
})
