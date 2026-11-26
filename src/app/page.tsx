import * as React from "react"
import Link from "next/link"
import { Shield, CheckCircle2, FileCheck, Headphones, Mic, FileText, Database } from "lucide-react"
import { SITE_STATS, PROJECT_DOMAINS } from "@/config/site-stats"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"

export default function Home() {
  return (
    <div className="flex flex-col bg-white text-[#0f172a]">
      {/* ─── 1. HERO SECTION ─── */}
      <section className="relative border-b border-[#e2e8f0] bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 text-center sm:text-start">
          <div className="space-y-6 max-w-3xl">
            {/* Status / Category Badge */}
            <div className="inline-flex items-center gap-2">
              <Badge variant="accent">منصة بيانات الذكاء الاصطناعي والتفريغ اللغوي</Badge>
            </div>

            {/* Primary Headline (One Clear Protagonist) */}
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0f172a] leading-[1.25]">
              حلول جمع البيانات الصوتية وتدريب نماذج الذكاء الاصطناعي
            </h1>

            {/* Subheading: Under 65 characters per line */}
            <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-prose">
              نوفر مجموعات بيانات لغوية وصوتية عالية الدقة لتدريب النماذج والشركات التقنية، مع إتاحة فرص عمل موثوقة للمفرغين والمعلقين الصوتيين في مصر والعالم العربي.
            </p>

            {/* Action Buttons: Clear user-facing verbs, no decorative arrows */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center sm:justify-start">
              <Link href="/register">
                <Button size="lg" className="w-full sm:w-auto">
                  انضم كمعلق أو مفرغ صوتي
                </Button>
              </Link>
              <Link href="#domains">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  استعرض مجالات المشاريع
                </Button>
              </Link>
            </div>

            {/* Trust Row: Real facts, no flashy icons */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-y-2 gap-x-6 pt-4 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#0B6B63]" />
                اتفاقيات سرية موثقة (NDA)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                نظام جودة خماسي المراحل
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileCheck className="w-4 h-4 text-[#0B6B63]" />
                تسليم مستحقات دوري وموثق
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 2. VERIFIED STATS STRIP ─── */}
      <section className="bg-[#f8fafc] border-b border-[#e2e8f0] py-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-start">
            <div className="space-y-1">
              <div className="text-3xl font-bold text-[#0f172a] tabular-nums">{SITE_STATS.expertsCount}</div>
              <div className="text-xs font-semibold text-[#475569]">خبير ولغوي معتمد</div>
              <p className="text-xs text-[#64748b]">شبكة نشطة للمهام اللغوية</p>
            </div>
            <div className="space-y-1">
              <div className="text-3xl font-bold text-[#0f172a] tabular-nums">{SITE_STATS.languagesCount}</div>
              <div className="text-xs font-semibold text-[#475569]">لغة ولهجة إقليمية</div>
              <p className="text-xs text-[#64748b]">تغطية واسعة للهجات العربية</p>
            </div>
            <div className="space-y-1">
              <div className="text-3xl font-bold text-[#0f172a] tabular-nums">{SITE_STATS.deliveredProjectsCount}</div>
              <div className="text-xs font-semibold text-[#475569]">مشروع منجز للعملاء</div>
              <p className="text-xs text-[#64748b]">بيانات جاهزة لتدريب النماذج</p>
            </div>
            <div className="space-y-1">
              <div className="text-3xl font-bold text-[#0f172a] tabular-nums">{SITE_STATS.qualityStagesCount}</div>
              <div className="text-xs font-semibold text-[#475569]">ضمان وتدقيق الجودة</div>
              <p className="text-xs text-[#64748b]">مراجعة بشرية وآلية متقدمة</p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 3. PROJECT DOMAINS TABLE ─── */}
      <section id="domains" className="py-16 border-b border-[#e2e8f0] bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-[#0f172a]">مجالات العمل والمشاريع المتاحة</h2>
            <p className="text-sm text-[#475569] max-prose">
              نعمل مع مختبرات الذكاء الاصطناعي على إنتاج مجموعات بيانات متخصصة. نلتزم باتفاقيات عدم الإفصاح (NDA)، ونعرض هنا أنواع المهام والمواصفات الفنية المطلوبة.
            </p>
          </div>

          {/* Structured Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>مجال العمل</TableHead>
                <TableHead>نطاق المهام</TableHead>
                <TableHead>المواصفات الفنية</TableHead>
                <TableHead className="text-end">التسجيل والبدء</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PROJECT_DOMAINS.map((domain) => (
                <TableRow key={domain.id}>
                  <TableCell className="font-semibold text-[#0f172a]">
                    <div className="flex items-center gap-2">
                      {domain.id === "voice-collection" && <Mic className="w-4 h-4 text-[#0B6B63]" />}
                      {domain.id === "audio-transcription" && <Headphones className="w-4 h-4 text-[#0B6B63]" />}
                      {domain.id === "data-annotation" && <Database className="w-4 h-4 text-[#0B6B63]" />}
                      <span>{domain.titleAr}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-[#475569] max-w-sm">
                    {domain.descAr}
                  </TableCell>
                  <TableCell>
                    <Badge variant="neutral">{domain.specs}</Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <Link href="/register">
                      <Button variant="secondary" size="sm">
                        انضم للمهمة
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* ─── 4. REAL 4-STEP WORKFLOW ─── */}
      <section className="py-16 bg-[#f8fafc] border-b border-[#e2e8f0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-[#0f172a]">خطوات الانضمام والعمل</h2>
            <p className="text-sm text-[#475569] max-prose">
              تسلسل العمل واضح ومنظم من أول يوم لضمان جودة البيانات وحفظ مستحقات الفريلانسرز.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border border-[#e2e8f0] bg-white">
              <CardHeader>
                <div className="text-xs font-bold text-[#0B6B63] tabular-nums mb-1">01</div>
                <CardTitle className="text-base font-bold">إنشاء الحساب</CardTitle>
                <CardDescription className="text-xs">
                  سجل بياناتك الشخصية واختر لهجتك الأم واللغات التي تتقنها للمطابقة مع المشاريع المناسبة.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border border-[#e2e8f0] bg-white">
              <CardHeader>
                <div className="text-xs font-bold text-[#0B6B63] tabular-nums mb-1">02</div>
                <CardTitle className="text-base font-bold">توثيق الهوية</CardTitle>
                <CardDescription className="text-xs">
                  ارفع بطاقة الهوية وصورة التحقق لمرة واحدة في بيئة مشفرة لضمان حماية الحساب والمستحقات.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border border-[#e2e8f0] bg-white">
              <CardHeader>
                <div className="text-xs font-bold text-[#0B6B63] tabular-nums mb-1">03</div>
                <CardTitle className="text-base font-bold">إنجاز المهام</CardTitle>
                <CardDescription className="text-xs">
                  ابدأ تسجيل المقاطع الصوتية أو تدقيق النصوص وفق المتطلبات الفنية الموضحة في كل مشروع.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border border-[#e2e8f0] bg-white">
              <CardHeader>
                <div className="text-xs font-bold text-[#0B6B63] tabular-nums mb-1">04</div>
                <CardTitle className="text-base font-bold">استلام الأرباح</CardTitle>
                <CardDescription className="text-xs">
                  بعد مراجعة الجودة، تُحول أرباحك دورياً إلى وسيلة الدفع المعتمدة لديك (فودافون كاش، إنستاباي، بنك).
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* ─── 5. TECHNICAL STANDARDS & CONFIDENTIALITY ─── */}
      <section className="py-14 bg-white border-b border-[#e2e8f0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#e2e8f0] rounded-lg p-6 sm:p-8 bg-[#f8fafc] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h3 className="text-lg font-bold text-[#0f172a]">معايير فنية صارمة واتفاقيات سرية موثقة</h3>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                ندعم صيغ الصوت المعيارية ({SITE_STATS.audioSampleRates} بدقة عالية) مع عزل الملفات الحساسة في خوادم مشفرة وتطبيق اتفاقيات سرية (NDA) مع المستقلين والشركاء لضمان أعلى معايير أمان البيانات.
              </p>
            </div>
            <div className="shrink-0 flex gap-3">
              <Link href="/register">
                <Button variant="primary">
                  سجل كفريلانسر الآن
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
