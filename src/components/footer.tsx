"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Mail, Phone, Globe2 } from "lucide-react"
import { useLanguage } from "@/lib/i18n/context"
import { Logo } from "@/components/logo"

export function Footer() {
  const pathname = usePathname()
  const { locale } = useLanguage()
  if (pathname !== "/") return null

  const L = (en: string, ar: string) => (locale === "ar" ? ar : en)

  return (
    <footer className="bg-card border-t border-border">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="space-y-3 md:col-span-1">
            <Logo href="/" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              {L(
                "Speech data collection, transcription and annotation for AI teams. Cairo, Egypt.",
                "جمع البيانات الصوتية وتفريغها وتوسيمها لفرق الذكاء الاصطناعي. القاهرة، مصر."
              )}
            </p>
            <div className="flex gap-2 pt-1">
              <a
                href="https://www.linkedin.com/in/abdallah-shehab"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center border border-border text-muted-foreground hover:text-primary-text"
              >
                <Globe2 className="w-4 h-4" />
              </a>
              <a
                href="https://wa.me/201026744042"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center border border-border text-muted-foreground hover:text-primary-text"
              >
                <Phone className="w-4 h-4" />
              </a>
              <a
                href="mailto:info@shehab-tech.com"
                aria-label="Email"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center border border-border text-muted-foreground hover:text-primary-text"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Services */}
          <div>
            <h4 className="text-sm font-bold text-foreground mb-3">{L("Services", "الخدمات")}</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>{L("Long-form audio production", "إنتاج صوتي طويل المدة")}</li>
              <li>{L("Audio transcription", "تفريغ صوتي")}</li>
              <li>{L("Data annotation", "توسيم البيانات")}</li>
              <li>{L("Training datasets", "مجموعات التدريب")}</li>
            </ul>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-sm font-bold text-foreground mb-3">{L("Platform", "المنصة")}</h4>
            <ul className="space-y-2">
              <li>
                <Link href="/projects" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary-text">
                  {L("Open projects", "المشاريع المتاحة")}
                </Link>
              </li>
              <li>
                <Link href="/register" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary-text">
                  {L("Register as a speaker", "سجل كمتحدث")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary-text">
                  {L("Terms and NDAs", "الشروط واتفاقيات السرية")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-bold text-foreground mb-3">{L("Contact", "تواصل")}</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <a href="mailto:info@shehab-tech.com" className="hover:text-primary-text" dir="ltr">
                  info@shehab-tech.com
                </a>
              </li>
              <li>
                <a href="https://wa.me/201026744042" target="_blank" rel="noopener noreferrer" className="hover:text-primary-text" dir="ltr">
                  +20 1026 744 042
                </a>
              </li>
              <li className="flex items-center gap-2">
                <span>{L("WeChat", "ويتشات")}</span>
                <span dir="ltr" className="font-mono">AS01026744042</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border">
          <p className="text-xs text-muted-foreground">
            {L("© 2026 SHEHAB TECH. All rights reserved.", "© 2026 شهاب تك. جميع الحقوق محفوظة.")}
          </p>
        </div>
      </div>
    </footer>
  )
}
