import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import NextTopLoader from "nextjs-toploader";
import { Suspense } from "react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { PushNotificationManager } from "@/components/push-notification-manager";
import { SplashScreen } from "@/components/splash-screen";
import { LanguageProvider } from "@/lib/i18n/context";
import { Locale } from "@/lib/i18n/types";
import { getCurrentUser } from "@/lib/auth";

export const viewport: Viewport = {
  themeColor: "#1e293b",
  width: "device-width",
  initialScale: 1,
};

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SHEHAB TECH | AI Data Collection & Freelance Platform",
    template: "%s | SHEHAB TECH"
  },
  description: "Join SHEHAB TECH, the leading platform for AI data collection, voice recording, and annotation. Earn money as a freelancer by contributing to the future of AI.",
  manifest: "/manifest",
  keywords: ["AI data collection", "freelance arabic", "voice recording tasks", "data annotation", "work from home egypt", "shehab tech"],
  authors: [{ name: "SHEHAB TECH Team" }],
  creator: "SHEHAB TECH",
  openGraph: {
    type: "website",
    locale: "ar_AR",
    url: "https://shehab-tech.com",
    title: "SHEHAB TECH | AI Data Collection & Freelance",
    description: "Earn money through AI training tasks. Join thousands of freelancers at SHEHAB TECH.",
    siteName: "SHEHAB TECH",
  },
  twitter: {
    card: "summary_large_image",
    title: "SHEHAB TECH | AI Data Collection",
    description: "Start your freelance career in AI data collection today.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let currentUser: any = null;
  let locale: Locale = "ar"; // Default Arabic as requested
  
  try {
    const cookieStore = await cookies();
    const rawLocale = cookieStore.get("app_locale")?.value;
    if (rawLocale === "en") {
      locale = "en";
    }

    currentUser = await getCurrentUser();
  } catch (e) {
    console.error("Layout auth error:", e);
  }

  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body className={`${ibmPlexSansArabic.variable} font-sans min-h-screen flex flex-col antialiased bg-background text-foreground`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          forcedTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <LanguageProvider initialLocale={locale}>
            <Suspense fallback={null}>
              <NextTopLoader
                color="#0B6B63"
                initialPosition={0.08}
                crawlSpeed={200}
                height={3}
                crawl={true}
                showSpinner={false}
                easing="ease"
                speed={200}
                shadow="0 0 8px #4f46e5"
                zIndex={1600}
                showAtBottom={false}
              />
            </Suspense>
            <SplashScreen />
            <Navbar user={currentUser} />
            <main className="flex-grow pt-20">
              {children}
            </main>
            <Footer />
            <PWAInstallPrompt />
            <PushNotificationManager />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
