"use server"

import { prisma } from "@/lib/prisma"
import { createClientServer } from "@/lib/supabase"
import { revalidatePath } from "next/cache"
import { cookies, headers } from "next/headers"
import { checkLoginThrottle, recordLoginFailure, throttleMessage, clientIp, CAPTCHA_REQUIRED_MESSAGE } from "@/lib/login-guard"
import { verifyBotCheck } from "@/lib/bot-check"
import { createNotification } from "@/app/actions/notifications"

export async function registerUser(formData: FormData) {
  try {
    const email = (formData.get("email") as string).toLowerCase().trim()
    const password = formData.get("password") as string
    const firstName = formData.get("firstName") as string
    const lastName = formData.get("lastName") as string
    const middleName = formData.get("middleName") as string | null
    const gender = formData.get("gender") as string
    const country = formData.get("country") as string
    const age = parseInt(formData.get("age") as string)
    const phone = formData.get("phone") as string
    const whatsapp = formData.get("whatsapp") as string
    const teamLeaderId = formData.get("teamLeaderId") as string | null

    if (!email || !password || !firstName || !lastName) {
      return { success: false, error: "Missing required fields" }
    }

    const formatPhone = (p: string | null) => {
      if (!p) return null;
      let cleaned = p.replace(/[\s\-\(\)\+]/g, ''); // remove spaces, dashes, parentheses, and +
      cleaned = cleaned.replace(/^0+/, ''); // remove all leading zeros
      // Remove common country codes if present (Egypt, KSA, UAE, Morocco, Algeria, etc.)
      cleaned = cleaned.replace(/^(20|966|971|212|213|962|965|968|973|974)/, '');
      // If after removing country code it still starts with 0 (e.g. they typed +20 010), remove it again
      cleaned = cleaned.replace(/^0+/, '');
      return cleaned;
    }

    const cleanPhone = formatPhone(phone) as string;
    const cleanWhatsapp = formatPhone(whatsapp) as string;

    // Check for duplicate phone
    if (cleanPhone) {
      const existingPhone = await prisma.user.findFirst({
        where: { phone: cleanPhone }
      });
      if (existingPhone) {
        return { success: false, error: "هذا الرقم مسجل مسبقاً. الرجاء استخدام رقم آخر." }
      }
    }

    const botCheck = verifyBotCheck({
      challenge: formData.get("challenge") as string,
      ts: formData.get("ts") as string,
      sig: formData.get("sig") as string,
      solution: formData.get("solution") as string,
      honeypot: formData.get("botcheck_hp") as string,
    })
    // Registration is never blocked by the quick check. If it did not complete, the
    // person still gets their account: log it and carry on.
    if (!botCheck.ok) {
      console.warn("[bot-check] registration passed without a valid check:", botCheck.reason)
    }

    const captchaToken = (formData.get("captchaToken") as string) || ""
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !captchaToken) {
      return { success: false, error: CAPTCHA_REQUIRED_MESSAGE }
    }

    const supabase = await createClientServer()

    // 1. Sign up in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
        },
        ...(captchaToken ? { captchaToken } : {}),
      }
    })

    if (authError) {
      return { success: false, error: authError.message }
    }

    if (!authData.user) {
      return { success: false, error: "Authentication failed" }
    }

    // 2. Create user in Prisma PostgreSQL
    await prisma.user.create({
      data: {
        id: authData.user.id, // Sync with Supabase Auth ID
        email,
        firstName,
        lastName,
        middleName,
        gender,
        country,
        age,
        phone: cleanPhone,
        whatsapp: cleanWhatsapp,
        verificationStatus: "NOT_VERIFIED",
        teamLeaderId: teamLeaderId || null,
        teamRole: teamLeaderId ? "TRANSCRIBER" : null, // Default to TRANSCRIBER if joining a team
      }
    })

    // 3. Create welcome notification
    await createNotification(
      authData.user.id,
      "Welcome to SHEHAB TECH! 🎉",
      `Hi ${firstName}! Your account has been created. Complete your profile and verify your identity to start earning.`,
      "/member/verification"
    )

    const cookieStore = await cookies()
    const thirtyDays = 60 * 60 * 24 * 30;
    cookieStore.set("userId", authData.user.id, { httpOnly: true, path: "/", maxAge: thirtyDays })
    cookieStore.set("userRole", "MEMBER", { httpOnly: true, path: "/", maxAge: thirtyDays })

    return { success: true, userId: authData.user.id }
  } catch (error: any) {
    console.error("Registration error:", error)
    return { success: false, error: "An error occurred during registration." }
  }
}

export async function loginUser(formData: FormData) {
  try {
    const email = (formData.get("email") as string).toLowerCase().trim()
    const password = formData.get("password") as string

    if (!email || !password) {
      return { success: false, error: "Email and password are required" }
    }

    const botCheck = verifyBotCheck({
      challenge: formData.get("challenge") as string,
      ts: formData.get("ts") as string,
      sig: formData.get("sig") as string,
      solution: formData.get("solution") as string,
      honeypot: formData.get("botcheck_hp") as string,
    })
    // The quick check never blocks a sign-in. A slow phone or a stale challenge must
    // not lock a real person out, so a missing or failed check is only logged.
    if (!botCheck.ok) {
      console.warn("[bot-check] sign-in passed without a valid check:", botCheck.reason)
    }

    const headersList = await headers()
    const ip = clientIp(headersList)

    const before = await checkLoginThrottle(email)
    if (before.blocked) {
      return { success: false, error: throttleMessage(before.minutesLeft) }
    }

    const captchaToken = (formData.get("captchaToken") as string) || ""
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !captchaToken) {
      return { success: false, error: CAPTCHA_REQUIRED_MESSAGE }
    }

    const supabase = await createClientServer()

    // 1. Sign in with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
      ...(captchaToken ? { options: { captchaToken } } : {}),
    })

    if (authError) {
      // Only a wrong password counts towards the wait. Anything else (an unconfirmed
      // address, a limit from Supabase) is not the person's fault and must not bring
      // them closer to being blocked.
      const wrongPassword =
        authError.code === "invalid_credentials" ||
        (authError.status === 400 && /invalid login credentials/i.test(authError.message || ""))

      if (wrongPassword) {
        await recordLoginFailure(email, ip)
        const after = await checkLoginThrottle(email)
        if (after.blocked) {
          return { success: false, error: throttleMessage(after.minutesLeft) }
        }
      }
      return { success: false, error: "Invalid email or password" }
    }

    // 2. Fetch role and status from Prisma
    const user = await prisma.user.findUnique({ 
      where: { id: authData.user.id },
      select: { role: true, isApproved: true, canReviewQC: true, canApproveApplications: true }
    })

    if (!user) {
      await supabase.auth.signOut()
      return { success: false, error: "This account has been deleted and you cannot log in." }
    }

    if (user?.role === "MODERATOR" && !user.isApproved) {
      await supabase.auth.signOut()
      return { success: false, error: "Your Moderator account is pending Admin approval." }
    }

    // Set legacy session cookies for compatibility with current components
    // (Ideally we should use supabase.auth.getSession in middleware/components)
    const cookieStore = await cookies()
    const thirtyDays = 60 * 60 * 24 * 30;
    cookieStore.set("userId", authData.user.id, { httpOnly: true, path: "/", maxAge: thirtyDays })
    cookieStore.set("userRole", user.role || "MEMBER", { httpOnly: true, path: "/", maxAge: thirtyDays })
    cookieStore.set("canReviewQC", user.canReviewQC ? "true" : "false", { httpOnly: true, path: "/", maxAge: thirtyDays })
    cookieStore.set("canApproveApplications", user.canApproveApplications ? "true" : "false", { httpOnly: true, path: "/", maxAge: thirtyDays })

    revalidatePath("/")
    return { success: true, role: user?.role || "MEMBER" }
  } catch (error: any) {
    console.error("Login error:", error)
    return { success: false, error: "An error occurred during login." }
  }
}

export async function resetPasswordAction(formData: FormData) {
  try {
    const email = (formData.get("email") as string).toLowerCase().trim()
    const supabase = await createClientServer()
    
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://shehab-tech.com'}/auth/callback?next=/member/profile/edit`,
    })
    
    if (error) {
      return { success: false, error: error.message }
    }
    
    return { success: true }
  } catch (error: any) {
    console.error("Reset password error:", error)
    return { success: false, error: "An error occurred while resetting password." }
  }
}

export async function updatePasswordAction(formData: FormData) {
  try {
    const password = formData.get("password") as string
    const supabase = await createClientServer()
    
    const { error } = await supabase.auth.updateUser({ password })
    
    if (error) {
      return { success: false, error: error.message }
    }
    
    return { success: true }
  } catch (error: any) {
    console.error("Update password error:", error)
    return { success: false, error: "An error occurred while updating password." }
  }
}
