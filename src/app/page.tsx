"use client"

import * as React from "react"
import Link from "next/link"
import { 
  ArrowRight, Users, Award, 
  Shield, Globe2, Zap, DollarSign,
  Star, Smartphone, CheckCircle, Mic, FileText, Search,
  Headphones, Database, Layers, CheckSquare, Lock, Phone, Mail, MessageSquare
} from "lucide-react"
import { useLanguage } from "@/lib/i18n/context"
import { QuoteRequestForm } from "@/components/quote-request-form"

export default function Home() {
  const { locale } = useLanguage()
  const L = (en: string, ar: string) => (locale === "ar" ? ar : en)
  const quoteHref = `mailto:info@shehab-tech.com?subject=${encodeURIComponent(L("Quote request: AI data project", "طلب عرض سعر: مشروع بيانات"))}&body=${encodeURIComponent(L("Company:\nLanguages needed:\nData type (audio, transcription, annotation):\nApproximate volume:\nDeadline:\n", "الشركة:\nاللغات المطلوبة:\nنوع البيانات (صوت، تفريغ، توسيم):\nالحجم التقريبي:\nالموعد النهائي:\n"))}`
  return (
    <div className="flex flex-col">
      {/* ─── HERO SECTION ─── */}
      <section className="relative min-h-[90vh] flex items-center overflow-hidden bg-background section-pattern">
        {/* Subtle Ambient Glow */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] right-[-5%] w-[550px] h-[550px] rounded-full opacity-20 dark:opacity-15 blur-[120px]" style={{ background: 'radial-gradient(circle, #4f46e5, transparent 70%)' }} />
          <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full opacity-15 dark:opacity-10 blur-[100px]" style={{ background: 'radial-gradient(circle, #7c3aed, transparent 70%)' }} />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 relative z-10 w-full">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            
            {/* Left Content */}
            <div className="space-y-8 animate-fade-in text-center lg:text-start">
              
              {/* Trust Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border border-primary/20 bg-primary/5 text-primary shadow-sm">
                <Zap className="w-4 h-4 fill-primary text-primary" />
                <span>{L("SHEHAB TECH · COMPANY PROFILE 2026","شهاب تك · ملف الشركة 2026")}</span>
              </div>

              {/* Main Headline */}
              <div className="space-y-4">
                <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.08] text-foreground">
                  {L("Data Collection &", "جمع البيانات و")}
                  <span className="block gradient-text">{L("AI Solutions", "حلول الذكاء الاصطناعي")}</span>
                </h1>
                <p className="text-base sm:text-lg md:text-xl text-foreground/75 max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
                  {L("We provide high-quality data collection and AI training datasets tailored for multilingual applications. Built for AI labs and technology companies.","نوفر خدمات جمع بيانات عالية الجودة ومجموعات بيانات لتدريب الذكاء الاصطناعي مخصصة للتطبيقات متعددة اللغات. مصممة لمعامل الذكاء الاصطناعي وشركات التقنية.")}
                </p>
                <div className="flex flex-wrap gap-2 pt-1 justify-center lg:justify-start text-xs font-semibold text-foreground/60">
                  <span className="px-3 py-1 bg-card rounded-lg border border-border">{L("Audio Production","إنتاج صوتي")}</span>
                  <span className="px-3 py-1 bg-card rounded-lg border border-border">{L("Audio Transcription","تفريغ صوتي")}</span>
                  <span className="px-3 py-1 bg-card rounded-lg border border-border">{L("Data Annotation","توسيم البيانات")}</span>
                  <span className="px-3 py-1 bg-card rounded-lg border border-border">{L("AI Training Data","بيانات تدريب الذكاء الاصطناعي")}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
                <Link href="/register" className="btn-primary inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base sm:text-lg font-bold">
                  {L("Join as Expert Free","انضم كخبير مجانًا")} <ArrowRight className="w-5 h-5" />
                </Link>
                <Link href="/projects" className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base sm:text-lg font-bold border border-border bg-card/60 hover:bg-card hover:border-primary/40 transition-all text-foreground">
                  {L("Browse Active Tasks","تصفح المهام الحالية")}
                </Link>
                <a href="#quote" className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base sm:text-lg font-bold border border-primary/40 bg-primary/10 hover:bg-primary/20 transition-all text-foreground">
                  {L("For Companies: Request a Quote","للشركات: اطلب عرض سعر")}
                </a>
              </div>

              {/* Pillars */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-6 pt-2">
                {[
                  { icon: CheckCircle, text: L("High Precision (Multi-Stage QC)","دقة عالية (مراجعة جودة متعددة المراحل)") },
                  { icon: Shield, text: L("Strict Data Confidentiality","سرية صارمة للبيانات") },
                  { icon: Globe2, text: L("100+ Covered Languages","أكثر من 100 لغة مغطاة") },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs sm:text-sm font-medium text-foreground/70">
                    <item.icon className="w-4 h-4 text-emerald-500" />
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Live Interactive Platform Preview */}
            <div className="relative animate-slide-up stagger-2 hidden lg:block">
              <div className="glass rounded-3xl p-7 space-y-6 shadow-2xl relative border border-border/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground/60">{L("Global Operations Center","مركز العمليات العالمي")}</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">{L("Production Ready","جاهز للإنتاج")}</span>
                </div>

                <div>
                  <p className="text-xs font-semibold text-foreground/50 mb-1">{L("Expert Network Deployment","شبكة الخبراء")}</p>
                  <div className="text-4xl font-black text-foreground tracking-tight">2,000+ <span className="text-xl text-foreground/50 font-medium">{L("Linguists & Experts","لغويون وخبراء")}</span></div>
                </div>
                
                {/* Metric Waves */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-foreground/50 font-medium">
                    <span>{L("Quality Assurance Acceptance","قبول ضمان الجودة")}</span>
                    <span className="text-primary font-bold">{L("Multi-Stage Verified","موثق بمراحل متعددة")}</span>
                  </div>
                  <div className="flex items-end gap-1.5 h-16 pt-2">
                    {[35, 55, 42, 78, 50, 88, 65, 92, 70, 98, 85, 96].map((h, i) => (
                      <div 
                        key={i} 
                        className="flex-1 rounded-t transition-all hover:opacity-100" 
                        style={{ 
                          height: `${h}%`, 
                          background: i >= 9 ? 'linear-gradient(to top, #4f46e5, #7c3aed)' : 'rgba(99,102,241,0.2)',
                          opacity: i >= 9 ? 1 : 0.7
                        }} 
                      />
                    ))}
                  </div>
                </div>
                
                {/* Micro Stats */}
                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-border">
                  {[
                    { label: L("Global Languages","لغات عالمية"), value: '100+', color: 'text-primary' },
                    { label: 'Long-Form Audio', value: 'Studio WAV', color: 'text-emerald-500' },
                    { label: L("Completed Batches","دفعات مكتملة"), value: '100+', color: 'text-amber-500' },
                  ].map((stat, i) => (
                    <div key={i} className="text-center p-2 rounded-xl bg-background/50 border border-border/50">
                      <p className={`text-lg font-black ${stat.color}`}>{stat.value}</p>
                      <p className="text-[10px] text-foreground/50 font-semibold">{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Floating Task Badge */}
              <div className="absolute -top-4 -right-4 glass rounded-2xl p-3.5 flex items-center gap-3 shadow-xl animate-float border border-primary/20">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 text-primary">
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">{L("Long-Form Audio","صوت طويل المدة")}</p>
                  <p className="text-[10px] text-emerald-500 font-semibold">{L("16kHz / 44.1kHz Multi-Dialect","16kHz / 44.1kHz متعدد اللهجات")}</p>
                </div>
              </div>

              {/* Floating Payment Badge */}
              <div className="absolute -bottom-4 -left-4 glass rounded-2xl p-3.5 flex items-center gap-3 shadow-xl border border-emerald-500/20">
                <div className="w-9 h-9 rounded-full flex items-center justify-center bg-emerald-500/10 text-emerald-500">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">{L("Reliable Payouts","مدفوعات موثوقة")}</p>
                  <p className="text-[10px] text-foreground/50">{L("Fast Automated Verification","تحقق آلي سريع")}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── NUMBERS & WHY PARTNER WITH US ─── */}
      <section className="py-16 bg-card border-y border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-primary px-3 py-1 rounded-full bg-primary/10">{L("Why Partner With Us","لماذا تشاركنا")}</span>
            <h2 className="text-3xl font-black text-foreground">{L("Data Driving the AI Future","بيانات تقود مستقبل الذكاء الاصطناعي")}</h2>
            <p className="text-sm text-foreground/60">{L("Managing a vast network of 2,000+ experts to support AI operations at scale.","ندير شبكة واسعة من أكثر من 2,000 خبير لدعم عمليات الذكاء الاصطناعي على نطاق واسع.")}</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { label: L("Global Experts","خبراء حول العالم"), value: "2,000+", icon: Users, color: "#4f46e5", sub: L("Vetted language specialists","متخصصون لغويون تم اختيارهم") },
              { label: L("Languages Covered","اللغات المغطاة"), value: "100+", icon: Globe2, color: "#7c3aed", sub: L("Major & regional dialects","لغات رئيسية ولهجات إقليمية") },
              { label: L("Delivered Projects","مشاريع تم تسليمها"), value: "100+", icon: Star, color: "#10b981", sub: L("AI-ready training datasets","بيانات تدريب جاهزة للذكاء الاصطناعي") },
              { label: L("Quality System","نظام الجودة"), value: L("5-Stage","5 مراحل"), icon: Award, color: "#f59e0b", sub: L("Rigorous QA verification","مراجعة جودة صارمة") },
            ].map((stat, i) => (
              <div key={i} className="text-center space-y-2 group p-4 rounded-2xl bg-background/50 border border-border/60">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-2 transition-transform group-hover:scale-110" style={{ background: `${stat.color}15` }}>
                  <stat.icon className="w-6 h-6" style={{ color: stat.color }} />
                </div>
                <div className="text-3xl font-black text-foreground">{stat.value}</div>
                <div className="text-xs font-bold text-foreground/70 uppercase tracking-wider">{stat.label}</div>
                <p className="text-[11px] text-foreground/50">{stat.sub}</p>
              </div>
            ))}
          </div>

          {/* 4 Pillars */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
            {[
              { title: L("High Precision","دقة عالية"), desc: L("High accuracy backed by multi-stage quality control.","دقة عالية مدعومة بمراقبة جودة متعددة المراحل."), icon: CheckSquare },
              { title: L("Scalable Capacity","طاقة قابلة للتوسع"), desc: L("Flexible teams that grow with your demand.","فرق مرنة تنمو مع طلبك."), icon: Layers },
              { title: L("Audio Production","إنتاج صوتي"), desc: L("Long-form recording and transcription at scale.","تسجيل وتفريغ طويل المدة على نطاق واسع."), icon: Headphones },
              { title: L("AI-Ready Data","بيانات جاهزة للذكاء الاصطناعي"), desc: L("Clean, structured data built specifically for AI models.","بيانات نظيفة ومنظمة مصممة خصيصًا لنماذج الذكاء الاصطناعي."), icon: Database },
            ].map((p, i) => (
              <div key={i} className="p-5 rounded-2xl border border-border/80 bg-background/70 space-y-2">
                <p.icon className="w-6 h-6 text-primary mb-1" />
                <h3 className="font-bold text-foreground text-base">{p.title}</h3>
                <p className="text-xs text-foreground/60 leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── WHAT WE DO (4 CORE SERVICES) ─── */}
      <section className="py-24 bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-primary px-3 py-1 rounded-full bg-primary/10">{L("What We Do","ماذا نقدم")}</span>
            <h2 className="text-3xl sm:text-5xl font-black text-foreground tracking-tight">{L("End-to-End ","من البداية للنهاية ")}<span className="gradient-text">{L("Multilingual Data Services","خدمات بيانات متعددة اللغات")}</span></h2>
            <p className="text-foreground/70 text-base sm:text-lg">
              {L("From recording to transcription to finished training datasets, delivered by language experts and managed by a dedicated core team.","من التسجيل إلى التفريغ إلى بيانات التدريب الجاهزة، بتنفيذ خبراء لغة وإدارة فريق أساسي مخصص.")}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {[
              { 
                num: "01", 
                title: L("Long-Form Audio Production","إنتاج الصوت طويل المدة"), 
                desc: L("Recording and production of extended audio in your target languages, dialects and accents.","تسجيل وإنتاج صوت طويل بلغاتك ولهجاتك ونبراتك المستهدفة."),
                icon: Mic,
                color: "#4f46e5"
              },
              { 
                num: "02", 
                title: L("Audio Transcription","تفريغ صوتي"), 
                desc: L("High-precision transcription backed by multi-stage quality control, across all supported languages.","تفريغ عالي الدقة مدعوم بمراقبة جودة متعددة المراحل، لكل اللغات المدعومة."),
                icon: FileText,
                color: "#7c3aed"
              },
              { 
                num: "03", 
                title: L("Data Annotation","توسيم البيانات"), 
                desc: L("Structured labeling of multilingual data, such as audio and text, to train and evaluate AI models.","توسيم منظم للبيانات متعددة اللغات، مثل الصوت والنص، لتدريب وتقييم نماذج الذكاء الاصطناعي."),
                icon: Search,
                color: "#10b981"
              },
              { 
                num: "04", 
                title: L("Multilingual Data Collection & AI Training Datasets","جمع البيانات متعددة اللغات ومجموعات تدريب الذكاء الاصطناعي"), 
                desc: L("Custom datasets collected and structured for training and evaluating AI models.","مجموعات بيانات مخصصة يتم جمعها وتنظيمها لتدريب وتقييم نماذج الذكاء الاصطناعي."),
                icon: Database,
                color: "#f59e0b"
              },
            ].map((service, i) => (
              <div key={i} className="glass p-7 rounded-3xl border border-border/80 card-hover space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: `${service.color}15` }}>
                    <service.icon className="w-6 h-6" style={{ color: service.color }} />
                  </div>
                  <span className="text-2xl font-black text-foreground/20">{service.num}</span>
                </div>
                <h3 className="text-xl font-bold text-foreground">{service.title}</h3>
                <p className="text-sm text-foreground/65 leading-relaxed">{service.desc}</p>
              </div>
            ))}
          </div>

          {/* Value Props for AI Teams */}
          <div className="mt-12 p-8 rounded-3xl bg-primary/5 border border-primary/20 grid md:grid-cols-3 gap-6">
            <div>
              <h4 className="font-bold text-foreground mb-1">{L("Consistent Quality","جودة ثابتة")}</h4>
              <p className="text-xs text-foreground/60">{L("Strict QA across every single language in your project pipeline.","مراجعة جودة صارمة لكل لغة في مشروعك.")}</p>
            </div>
            <div>
              <h4 className="font-bold text-foreground mb-1">{L("Accountable Core Team","فريق أساسي مسؤول")}</h4>
              <p className="text-xs text-foreground/60">{L("One dedicated project manager and team as your single point of contact.","مدير مشروع وفريق مخصص كنقطة اتصال واحدة لك.")}</p>
            </div>
            <div>
              <h4 className="font-bold text-foreground mb-1">{L("Scalable Capacity","طاقة قابلة للتوسع")}</h4>
              <p className="text-xs text-foreground/60">{L("Seamless capacity that scales up or down with your AI data roadmap.","طاقة تتوسع أو تتقلص بسلاسة مع خطة بياناتك.")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── LANGUAGE COVERAGE & REGIONAL POWERHOUSE ─── */}
      <section className="py-24 bg-card/40 border-y border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-primary px-3 py-1 rounded-full bg-primary/10">{L("Multilingual Capacity","الطاقة اللغوية")}</span>
            <h2 className="text-3xl sm:text-5xl font-black text-foreground">{L("Language Coverage at Scale","تغطية لغوية على نطاق واسع")}</h2>
            <p className="text-foreground/70 text-base">{L("Comprehensive multilingual support, from major world languages to regional dialects.","دعم متعدد اللغات، من لغات العالم الرئيسية إلى اللهجات الإقليمية.")}</p>
          </div>

          {/* Tiers */}
          <div className="grid md:grid-cols-3 gap-6">
            <div className="glass p-7 rounded-3xl border border-primary/30 space-y-4">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">{L("TIER 1 · High-Volume","المستوى 1 · حجم كبير")}</div>
              <p className="text-xs text-foreground/50">{L("100+ expert capacity per language","أكثر من 100 خبير لكل لغة")}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                {[L("Arabic (All Dialects)","العربية (كل اللهجات)"), L("Turkish","التركية"), L("English","الإنجليزية"), L("French","الفرنسية"), L("German","الألمانية"), L("Malay","الملايو"), L("Indonesian","الإندونيسية")].map((lang, i) => (
                  <span key={i} className="px-3 py-1.5 bg-background rounded-xl text-xs font-bold border border-border text-foreground">
                    {lang}
                  </span>
                ))}
              </div>
            </div>

            <div className="glass p-7 rounded-3xl border border-border/80 space-y-4">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500">{L("TIER 2 · Mid-Range","المستوى 2 · متوسط")}</div>
              <p className="text-xs text-foreground/50">{L("30–50+ expert capacity per language","30–50+ خبير لكل لغة")}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                {[L("Hindi","الهندية"), L("Urdu","الأردية"), L("Portuguese","البرتغالية"), L("Spanish","الإسبانية"), L("Swedish","السويدية")].map((lang, i) => (
                  <span key={i} className="px-3 py-1.5 bg-background rounded-xl text-xs font-bold border border-border text-foreground">
                    {lang}
                  </span>
                ))}
              </div>
            </div>

            <div className="glass p-7 rounded-3xl border border-border/80 space-y-4">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-500">{L("TIER 3 · Niche & Specialized","المستوى 3 · متخصص")}</div>
              <p className="text-xs text-foreground/50">{L("Specialized expert pool","مجموعة خبراء متخصصة")}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                {[L("Pashto","البشتو"), L("Persian","الفارسية"), L("Punjabi","البنجابية"), L("Bengali","البنغالية"), L("Thai","التايلاندية")].map((lang, i) => (
                  <span key={i} className="px-3 py-1.5 bg-background rounded-xl text-xs font-bold border border-border text-foreground">
                    {lang}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Regional Table */}
          <div className="glass rounded-3xl p-6 sm:p-8 border border-border/80 space-y-5">
            <h3 className="text-xl font-bold text-foreground">{L("Regional Powerhouse: Agile & Region-Focused Teams","قوة إقليمية: فرق مرنة تركز على كل منطقة")}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase tracking-wider text-foreground/50">
                    <th className="pb-3 font-bold">{L("Region","المنطقة")}</th>
                    <th className="pb-3 font-bold">{L("Team Locations","مواقع الفرق")}</th>
                    <th className="pb-3 font-bold">{L("Focus Languages","اللغات الأساسية")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  <tr>
                    <td className="py-4 font-bold text-foreground">{L("Middle East & North Africa","الشرق الأوسط وشمال أفريقيا")}</td>
                    <td className="py-4 text-foreground/70">{L("Egypt, Emirates, Saudi Arabia & regional network","مصر والإمارات والسعودية وشبكة إقليمية")}</td>
                    <td className="py-4 font-medium text-primary">{L("Arabic and its regional dialects","العربية ولهجاتها الإقليمية")}</td>
                  </tr>
                  <tr>
                    <td className="py-4 font-bold text-foreground">{L("Europe","أوروبا")}</td>
                    <td className="py-4 text-foreground/70">{L("Participant network distributed across the region","شبكة مشاركين موزعة في المنطقة")}</td>
                    <td className="py-4 font-medium text-primary">{L("English, French, German, Spanish, Turkish","الإنجليزية والفرنسية والألمانية والإسبانية والتركية")}</td>
                  </tr>
                  <tr>
                    <td className="py-4 font-bold text-foreground">{L("Asia","آسيا")}</td>
                    <td className="py-4 text-foreground/70">{L("Participant network distributed across the region","شبكة مشاركين موزعة في المنطقة")}</td>
                    <td className="py-4 font-medium text-primary">{L("Turkish, Urdu, Hindi & Asian languages","التركية والأردية والهندية ولغات آسيوية")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ─── HOW WE WORK (4 STEPS: SCOPE -> ASSEMBLE -> PRODUCE -> DELIVER) ─── */}
      <section id="about" className="py-24 bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-primary px-3 py-1 rounded-full bg-primary/10">{L("How We Work","كيف نعمل")}</span>
            <h2 className="text-3xl sm:text-5xl font-black text-foreground tracking-tight">From Brief to <span className="gradient-text">Delivery</span></h2>
            <p className="text-foreground/60 text-base sm:text-lg">{L("A simple, transparent workflow led by your dedicated Shehab Tech core team.","سير عمل بسيط وشفاف يقوده فريق شهاب تك الأساسي المخصص لك.")}</p>
          </div>

          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { step: "01", title: L("Scope","التحديد"), desc: L("We define languages, volumes, audio formats and quality targets with your team.","نحدد اللغات والأحجام وصيغ الصوت وأهداف الجودة مع فريقك."), icon: Search },
              { step: "02", title: L("Assemble","التجميع"), desc: L("Your core team is assigned and matched with qualified native language experts.","نعين فريقك الأساسي ونربطه بخبراء لغة أصليين مؤهلين."), icon: Users },
              { step: "03", title: L("Produce","الإنتاج"), desc: L("Experts record, transcribe and annotate under strict core-team supervision.","يسجل الخبراء ويفرغون ويوسمون تحت إشراف دقيق من الفريق الأساسي."), icon: Mic },
              { step: "04", title: L("Deliver","التسليم"), desc: L("AI-ready datasets delivered on schedule in your required format (WAV, JSON, etc.).","تسليم بيانات جاهزة للذكاء الاصطناعي في موعدها بالصيغة المطلوبة (WAV وJSON وغيرها)."), icon: CheckCircle },
            ].map((step, i) => (
              <div key={i} className="glass p-6 rounded-3xl border border-border/80 card-hover flex flex-col items-center text-center space-y-4">
                <div className="relative">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center border border-primary/20 bg-primary/10 text-primary">
                    <step.icon className="w-8 h-8" />
                  </div>
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full text-xs font-black flex items-center justify-center text-white bg-primary shadow-md">{step.step}</span>
                </div>
                <h3 className="text-lg font-bold text-foreground">{step.title}</h3>
                <p className="text-sm text-foreground/60 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 5-STAGE QUALITY SYSTEM & DATA SECURITY ─── */}
      <section className="py-24 bg-card/40 border-y border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Quality Stages */}
            <div className="space-y-6">
              <span className="text-xs font-bold uppercase tracking-widest text-primary px-3 py-1 rounded-full bg-primary/10">{L("Quality System","نظام الجودة")}</span>
              <h2 className="text-3xl sm:text-4xl font-black text-foreground">{L("Multi-Stage Quality Assurance","ضمان جودة متعدد المراحل")}</h2>
              <p className="text-foreground/70 text-sm leading-relaxed">
                {L("A structured, multi-stage system for reviewing and verifying data before it reaches your AI models.","نظام منظم متعدد المراحل لمراجعة البيانات والتحقق منها قبل وصولها إلى نماذجك.")}
              </p>

              <div className="space-y-3">
                {[
                  { num: "1", title: L("Expert Selection & Testing","اختيار الخبراء واختبارهم"), desc: L("Experts are tested on language proficiency and project fit.","يتم اختبار الخبراء في إتقان اللغة والملاءمة للمشروع.") },
                  { num: "2", title: L("Project Guidelines","إرشادات المشروع"), desc: L("Comprehensive instructions and audio specs provided before kickoff.","تعليمات ومواصفات صوتية كاملة قبل البدء.") },
                  { num: "3", title: L("Multi-Stage Review","مراجعة متعددة المراحل"), desc: L("Checked for acoustic compliance, sample rate, and transcription accuracy.","فحص الالتزام الصوتي ومعدل العينة ودقة التفريغ.") },
                  { num: "4", title: L("Error Correction","تصحيح الأخطاء"), desc: L("Any flagged recording is documented and returned for re-recording.","أي تسجيل عليه ملاحظات يتم توثيقه وإعادته لإعادة التسجيل.") },
                  { num: "5", title: L("Final Review","المراجعة النهائية"), desc: L("Final verification against client-agreed acceptance criteria before delivery.","تحقق نهائي وفق معايير القبول المتفق عليها مع العميل قبل التسليم.") },
                ].map((q, i) => (
                  <div key={i} className="flex items-start gap-4 p-3 rounded-2xl bg-background/60 border border-border/60">
                    <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center shrink-0">
                      {q.num}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-foreground">{q.title}</h4>
                      <p className="text-xs text-foreground/60">{q.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Data Security */}
            <div className="glass rounded-3xl p-8 border border-border/80 space-y-6 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-foreground">{L("Data Security & Confidentiality","أمن البيانات والسرية")}</h3>
                  <p className="text-xs text-foreground/50">{L("Protecting your IP and proprietary training data","حماية ملكيتك الفكرية وبيانات التدريب الخاصة بك")}</p>
                </div>
              </div>

              <div className="space-y-3 text-xs leading-relaxed text-foreground/75 divide-y divide-border/50">
                <div className="pt-2">
                  <p className="font-bold text-foreground">{L("Strict Confidentiality","سرية صارمة")}</p>
                  <p className="text-foreground/60">{L("Handling project info in line with strict bilateral NDAs and agreements.","التعامل مع معلومات المشروع وفق اتفاقيات عدم إفصاح واتفاقيات ثنائية صارمة.")}</p>
                </div>
                <div className="pt-3">
                  <p className="font-bold text-foreground">{L("Access Control","التحكم في الوصول")}</p>
                  <p className="text-foreground/60">{L("Encrypted token access; only assigned, verified personnel can access task files.","وصول مشفر بالرموز؛ فقط الأفراد المعينون والموثقون يصلون لملفات المهام.")}</p>
                </div>
                <div className="pt-3">
                  <p className="font-bold text-foreground">{L("Secure Data Handling & Deletion","معالجة البيانات وحذفها بأمان")}</p>
                  <p className="text-foreground/60">{L("Encrypted transmission via Cloudinary/Supabase and automatic data retention purge.","نقل مشفر عبر Cloudinary/Supabase وحذف تلقائي للبيانات بعد مدة الاحتفاظ.")}</p>
                </div>
                <div className="pt-3">
                  <p className="font-bold text-foreground">{L("Compliance Standards","معايير الامتثال")}</p>
                  <p className="text-foreground/60">{L("Adherence to international GDPR and PCI-DSS compliance frameworks.","الالتزام بأطر الامتثال الدولية GDPR وPCI-DSS.")}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── QUOTE REQUEST FORM ─── */}
      <section id="quote" className="py-24 bg-card/40 border-y border-border scroll-mt-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-primary px-3 py-1 rounded-full bg-primary/10">
              {L("For Companies","للشركات")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
              {L("Request a quote","اطلب عرض سعر")}
            </h2>
            <p className="text-foreground/60 max-w-xl mx-auto">
              {L(
                "Tell us what you need and we will come back with a price and a timeline. Usually within one working day.",
                "قول لنا محتاج إيه وهنرد عليك بالسعر والجدول الزمني، عادةً خلال يوم عمل واحد."
              )}
            </p>
          </div>

          <QuoteRequestForm />

          <p className="text-center text-xs text-foreground/50">
            {L("Prefer email?","تفضّل الإيميل؟")}{" "}
            <a href={quoteHref} className="text-primary font-bold hover:underline">info@shehab-tech.com</a>
          </p>
        </div>
      </section>

      {/* ─── LEADERSHIP & DIRECT CONTACT ─── */}
      <section className="py-24 relative overflow-hidden bg-background section-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center space-y-10">
          
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-primary px-3 py-1 rounded-full bg-primary/10">{L("Our Vision","رؤيتنا")}</span>
            <h2 className="text-3xl sm:text-5xl font-black text-foreground tracking-tight">
              {L("Bridging the Gap Between ","نربط بين ")}<span className="gradient-text">{L("Human Language & Technology","اللغة البشرية والتكنولوجيا")}</span>
            </h2>
            <p className="text-base sm:text-lg text-foreground/70 max-w-2xl mx-auto leading-relaxed">
              {L("Through expert data solutions, we connect linguistic diversity with technological innovation. Powered by accuracy and massive scale.","من خلال حلول بيانات احترافية، نربط التنوع اللغوي بالابتكار التقني بدقة وعلى نطاق واسع.")}
            </p>
          </div>

          {/* Contact Card */}
          <div className="glass p-8 sm:p-10 rounded-3xl border border-border/80 max-w-2xl mx-auto text-start space-y-6 shadow-2xl">
            <div className="border-b border-border/60 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-foreground">{L("Abdallah Shehab","عبدالله شهاب")}</h3>
                <p className="text-xs font-bold text-primary uppercase tracking-wider">{L("CEO & Founder · SHEHAB TECH","الرئيس التنفيذي والمؤسس · شهاب تك")}</p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-emerald-500/10 text-emerald-500 rounded-full border border-emerald-500/20 w-fit">
                {L("Open for Partnerships","متاح للشراكات")}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <a href="mailto:info@shehab-tech.com" className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border hover:border-primary/40 transition-all group">
                <Mail className="w-4 h-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-foreground/50">{L("Email","البريد الإلكتروني")}</p>
                  <p className="font-semibold text-foreground text-xs truncate">info@shehab-tech.com</p>
                </div>
              </a>

              <a href="https://wa.me/201026744042" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border hover:border-emerald-500/40 transition-all group">
                <Phone className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-foreground/50">{L("WhatsApp / Call","واتساب / اتصال")}</p>
                  <p dir="ltr" className="font-semibold text-foreground text-xs text-start">+20 1026 744 042</p>
                </div>
              </a>

              <a href="https://www.linkedin.com/in/abdallah-shehab" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border hover:border-primary/40 transition-all group">
                <Globe2 className="w-4 h-4 text-blue-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-foreground/50">{L("LinkedIn","لينكدإن")}</p>
                  <p className="font-semibold text-foreground text-xs">abdallah-shehab</p>
                </div>
              </a>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border">
                <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-foreground/50">{L("WeChat ID","معرّف WeChat")}</p>
                  <p className="font-semibold text-foreground text-xs font-mono">AS01026744042</p>
                </div>
              </div>
            </div>

            {/* ─── SCAN TO CONNECT (4 QR CODES) ─── */}
            <div className="pt-6 border-t border-border/60 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 fill-primary" /> {L("Scan to Connect","امسح للتواصل")}
                </p>
                <span className="text-[11px] text-foreground/50">{L("Instant Direct Messaging","مراسلة مباشرة فورية")}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { name: "WhatsApp", file: "/images/qr-whatsapp.png", link: "https://wa.me/201026744042" },
                  { name: "LinkedIn", file: "/images/qr-linkedin.png", link: "https://www.linkedin.com/in/abdallah-shehab" },
                  { name: "WeChat", file: "/images/qr-wechat.png", link: "#" },
                  { name: "DingTalk", file: "/images/qr-dingtalk.png", link: "#" },
                ].map((qr, i) => (
                  <div key={i} className="bg-white rounded-2xl p-2.5 shadow-md border border-border/60 text-center space-y-1.5 transition-transform hover:scale-105">
                    <img 
                      src={qr.file} 
                      alt={`${qr.name} QR Code`} 
                      className="w-full aspect-square object-contain rounded-xl"
                    />
                    <p className="text-[10px] font-black tracking-wider text-slate-900 uppercase">{qr.name}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <a href="#quote" className="btn-primary flex-1 text-center py-3.5 rounded-xl font-bold text-sm">
                {L("Request a Quote (Companies)","اطلب عرض سعر (للشركات)")}
              </a>
              <Link href="/register" className="btn-primary flex-1 text-center py-3.5 rounded-xl font-bold text-sm">
                {L("Register as Language Expert","سجل كخبير لغة")}
              </Link>
              <Link href="/projects" className="flex-1 text-center py-3.5 rounded-xl font-bold text-sm border border-border bg-card/60 hover:bg-card transition-all text-foreground">
                {L("Browse Active Projects","تصفح المشاريع الحالية")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
