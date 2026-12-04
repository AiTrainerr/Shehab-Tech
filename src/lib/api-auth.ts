import { createClientServer } from "@/lib/supabase"
import { prisma } from "@/lib/prisma"

const STAFF_ROLES = ["ADMIN", "SUPER_ADMIN", "MODERATOR", "QC_REVIEWER"]

export type ApiUser = { id: string; role: string; isStaff: boolean }

// Returns the signed-in user (from the Supabase session) or null.
export async function getApiUser(): Promise<ApiUser | null> {
  try {
    const supabase = await createClientServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true, canReviewQC: true },
    })
    if (!dbUser) return null
    const role = String(dbUser.role)
    return { id: user.id, role, isStaff: STAFF_ROLES.includes(role) || !!dbUser.canReviewQC }
  } catch {
    return null
  }
}
