"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, Mail, Phone, Globe2 } from "lucide-react"
import { useLanguage } from "@/lib/i18n/context"
import { QuoteRequestForm } from "@/components/quote-request-form"

export default function Home() {
  const { locale } = useLanguage()
  const L = (en: string, ar: string) => (locale === "ar" ? ar : en)
  const quoteHref = `mailto:info@shehab-tech.com?subject=${encodeURIComponent(
    L("Quote request: AI data project", "طلب عرض سعر: مشروع بيانات")
  )}&body=${encodeURIComponent(
    L(
      "Company:\nLanguages needed:\nData type (audio, transcription, annotation):\nApproximate volume:\nDeadline:\n",
      "الشركة:\nاللغات المطلوبة:\nنوع البيانات (صوت، تفريغ، توسيم):\nالحجم التقريبي:\nالموعد النهائي:\n"
    )
  )}`

  const services = [
    {
      title: L("Long-form audio production", "إنتاج صوتي طويل المدة"),
      desc: L(
        "Recording of scripted audio in the languages, dialects and accents you need, delivered as WAV files at the sample rate you specify.",
        "تسجيل صوتي من نصوص محددة باللغات واللهجات والنبرات التي تحتاجها، يُسلَّم كملفات WAV بمعدل العينة الذي تحدده."
      ),
    },
    {
      title: L("Audio transcription", "تفريغ صوتي"),
      desc: L(
        "Transcription of recorded audio, reviewed before delivery for accuracy against the source recording.",
        "تفريغ صوتي للملفات المسجلة، تتم مراجعته قبل التسليم للتأكد من مطابقته للتسجيل الأصلي."
      ),
    },
    {
      title: L("Data annotation", "توسيم البيانات"),
      desc: L(
        "Structured labelling of audio and text data against the schema and guidelines your model needs.",
        "توسيم منظم لبيانات الصوت والنص وفق المخطط والإرشادات التي يحتاجها نموذجك."
      ),
    },
    {
      title: L("Collection and training datasets", "جمع البيانات ومجموعات التدريب"),
      desc: L(
        "Collection and structuring of new datasets for training and evaluating speech and language models.",
        "جمع وتنظيم مجموعات بيانات جديدة لتدريب وتقييم نماذج الصوت واللغة."
      ),
    },
  ]

  const steps = [
    {
      title: L("Scope", "التحديد"),
      desc: L(
        "We agree the languages, volume, audio format, sample rate and acceptance criteria in writing before any recording starts.",
        "نتفق على اللغات والحجم وصيغة الصوت ومعدل العينة ومعايير القبول كتابةً قبل بدء أي تسجيل."
      ),
    },
    {
      title: L("Assemble", "التجميع"),
      desc: L(
        "A project manager is assigned and a team of native speakers is matched to the language and dialect.",
        "يُعيَّن مدير مشروع، ويُختار فريق من المتحدثين الأصليين بحسب اللغة واللهجة."
      ),
    },
    {
      title: L("Produce", "الإنتاج"),
      desc: L(
        "The team records, transcribes or annotates under the project guidelines, with each submission checked as it arrives.",
        "يسجل الفريق أو يفرّغ أو يوسم وفق إرشادات المشروع، ويتم فحص كل تسليم عند وصوله."
      ),
    },
    {
      title: L("Deliver", "التسليم"),
      desc: L(
        "Files are delivered in the agreed format and naming scheme, with a report of what was accepted and what was re-recorded.",
        "تُسلَّم الملفات بالصيغة والتسمية المتفق عليها، مع تقرير بما تم قبوله وما أُعيد تسجيله."
      ),
    },
  ]

  const quality = [
    {
      title: L("Speaker selection", "اختيار المتحدثين"),
      desc: L("Each speaker is checked for language and dialect before being assigned to a project.", "يتم التحقق من لغة كل متحدث ولهجته قبل إسناد المشروع له."),
    },
    {
      title: L("Written guidelines", "إرشادات مكتوبة"),
      desc: L("Recording instructions and audio specifications are given to the team before the first file.", "تُسلَّم تعليمات التسجيل ومواصفات الصوت للفريق قبل أول ملف."),
    },
    {
      title: L("File review", "مراجعة الملفات"),
      desc: L("Each file is checked for silence at the start and end, background noise, sample rate and clipping.", "يُفحص كل ملف من حيث الصمت في البداية والنهاية، والضجيج الخلفي، ومعدل العينة، والتشبع."),
    },
    {
      title: L("Re-recording", "إعادة التسجيل"),
      desc: L("Files that fail review are returned to the speaker with the reason and recorded again.", "الملفات التي لا تجتاز المراجعة تُعاد للمتحدث مع سبب الرفض وتُسجَّل مرة أخرى."),
    },
    {
      title: L("Final check", "الفحص النهائي"),
      desc: L("The accepted set is checked against the agreed count and naming before delivery.", "تُفحص المجموعة المقبولة مقابل العدد والتسمية المتفق عليهما قبل التسليم."),
    },
  ]

  const languageRows = [
    {
      region: L("Arabic and its dialects", "العربية ولهجاتها"),
      coverage: L("Egypt, Levant, Gulf, North Africa", "مصر، الشام، الخليج، شمال أفريقيا"),
    },
    {
      region: L("English", "الإنجليزية"),
      coverage: L("Neutral and regional accents", "لكنة محايدة ولكنهات إقليمية"),
    },
    {
      region: L("Turkish", "التركية"),
      coverage: L("Standard Turkish", "التركية القياسية"),
    },
    {
      region: L("French, German, Spanish, Portuguese", "الفرنسية، الألمانية، الإسبانية، البرتغالية"),
      coverage: L("European and Latin American", "أوروبية وأمريكية لاتينية"),
    },
    {
      region: L("Urdu, Hindi, Punjabi", "الأردية، الهندية، البنجابية"),
      coverage: L("Pakistan and India", "باكستان والهند"),
    },
    {
      region: L("Malay, Indonesian, Thai", "الملايو، الإندونيسية، التايلاندية"),
      coverage: L("Southeast Asia", "جنوب شرق آسيا"),
    },
    {
      region: L("Persian, Pashto", "الفارسية، البشتو"),
      coverage: L("Iran and Afghanistan", "إيران وأفغانستان"),
    },
  ]

  return (
    <div className="flex flex-col">
      {/* ─── HERO ─── */}
      <section className="border-b border-border">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="grid lg:grid-cols-[1.35fr_1fr] gap-12 lg:gap-16 items-start">
            <div className="text-start">
              <p className="text-sm font-medium text-muted-foreground">
                {L("SHEHAB TECH · Cairo, Egypt", "شهاب تك · القاهرة، مصر")}
              </p>
              <h1 className="mt-4 text-[32px] leading-[1.15] sm:text-[40px] lg:text-[52px] text-foreground">
                {L("Arabic speech data, recorded and reviewed to a written specification.", "بيانات صوتية عربية، تُسجَّل وتُراجع وفق مواصفات مكتوبة.")}
              </h1>
              <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-xl">
                {L(
                  "We collect, transcribe and annotate speech data for AI teams. Work is run by a core team in Cairo with native speakers for each language, and every file is checked against the brief before delivery.",
                  "نجمع ونفرّغ ونوسم البيانات الصوتية لفرق الذكاء الاصطناعي. يدير العمل فريق أساسي في القاهرة مع متحدثين أصليين لكل لغة، ويُفحص كل ملف مقابل المتطلبات قبل التسليم."
                )}
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <a href="#quote" className="btn-primary">
                  {L("Request a quote", "اطلب عرض سعر")}
                </a>
                <Link href="/projects" className="btn-secondary">
                  {L("See open projects", "شاهد المشاريع المتاحة")}
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <a href="mailto:info@shehab-tech.com" className="inline-flex items-center gap-2 hover:text-primary-text">
                  <Mail className="w-4 h-4" strokeWidth={1.5} /> info@shehab-tech.com
                </a>
                <a href="https://wa.me/201026744042" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-primary-text">
                  <Phone className="w-4 h-4" strokeWidth={1.5} /> <span dir="ltr">+20 1026 744 042</span>
                </a>
              </div>
            </div>

            {/* Typographic block instead of a mock dashboard: the four services, as plain rows. */}
            <div className="border-t border-border pt-6 lg:border-t-0 lg:border-s lg:ps-8">
              <p className="text-sm font-medium text-muted-foreground">{L("What we do", "ما نقدمه")}</p>
              <ul className="mt-4 divide-y divide-border">
                {services.map((s) => (
                  <li key={s.title} className="py-3">
                    <p className="text-[15px] font-bold text-foreground">{s.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SERVICES ─── */}
      <section className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-16">
          <h2 className="text-2xl sm:text-3xl text-foreground">{L("Services", "الخدمات")}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {L(
              "Four services, usually run together on the same project. Each one is priced per delivered file or per project, depending on the volume.",
              "أربع خدمات، تُنفَّذ عادةً معًا في المشروع نفسه. يُحدَّد سعر كل خدمة لكل ملف مُسلَّم أو لكل مشروع بحسب الحجم."
            )}
          </p>
          <div className="mt-8 divide-y divide-border border-y border-border">
            {services.map((s, i) => (
              <div key={s.title} className="grid sm:grid-cols-[auto_1fr] gap-x-6 gap-y-2 py-5">
                <span className="text-sm text-muted-foreground tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="text-base font-bold text-foreground">{s.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── HOW WE WORK ─── */}
      <section id="about" className="border-b border-border scroll-mt-24">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-[1fr_1.4fr] gap-10 lg:gap-16">
            <div>
              <h2 className="text-2xl sm:text-3xl text-foreground">{L("How a project runs", "كيف يسير المشروع")}</h2>
              <p className="mt-3 text-muted-foreground">
                {L(
                  "From the first call to the delivered files, in four steps.",
                  "من أول مكالمة إلى تسليم الملفات، في أربع خطوات."
                )}
              </p>
            </div>
            <ol className="divide-y divide-border border-y border-border">
              {steps.map((step, i) => (
                <li key={step.title} className="grid sm:grid-cols-[auto_1fr] gap-x-6 gap-y-1 py-5">
                  <span className="text-sm text-muted-foreground tabular-nums">{i + 1}.</span>
                  <div>
                    <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ─── LANGUAGES ─── */}
      <section className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-16">
          <h2 className="text-2xl sm:text-3xl text-foreground">{L("Languages we cover", "اللغات التي نغطيها")}</h2>
          <p className="mt-3 font-medium text-foreground">
            {L("12,500 voice talents, on the platform and on external projects", "12,500 متسجل صوت، على المنصة وفي مشاريع خارجية")}
          </p>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {L(
              "If your language is not on this list, ask: we will tell you plainly whether we can staff it.",
              "إن لم تكن لغتك في القائمة، اسأل: سنخبرك بصراحة إن كان لدينا متحدثون لها."
            )}
          </p>
          <div className="mt-8 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-start text-muted-foreground">
                  <th className="py-3 pe-4 text-start font-medium">{L("Language", "اللغة")}</th>
                  <th className="py-3 text-start font-medium">{L("Coverage", "التغطية")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {languageRows.map((row) => (
                  <tr key={row.region}>
                    <td className="py-3 pe-4 font-medium text-foreground">{row.region}</td>
                    <td className="py-3 text-muted-foreground">{row.coverage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ─── QUALITY & CONFIDENTIALITY ─── */}
      <section className="border-b border-border">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16">
            <div>
              <h2 className="text-2xl sm:text-3xl text-foreground">{L("How files are checked", "كيف تُفحص الملفات")}</h2>
              <ol className="mt-6 divide-y divide-border border-y border-border">
                {quality.map((q, i) => (
                  <li key={q.title} className="py-4">
                    <p className="text-[15px] font-bold text-foreground">
                      <span className="text-muted-foreground tabular-nums me-2">{i + 1}.</span>
                      {q.title}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{q.desc}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl text-foreground">{L("Confidentiality", "السرية")}</h2>
              <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
                <p>
                  {L(
                    "Project scripts and recordings belong to the client. We work under a signed NDA, and access to project files is limited to the people assigned to that project.",
                    "نصوص المشروع وتسجيلاته ملك للعميل. نعمل بموجب اتفاقية عدم إفصاح موقعة، والوصول إلى ملفات المشروع مقصور على من هم معنيون به."
                  )}
                </p>
                <p>
                  {L(
                    "Audio is stored in encrypted storage, transferred over HTTPS, and deleted after the retention period agreed in the contract.",
                    "يُخزَّن الصوت في مساحة تخزين مشفرة، ويُنقل عبر HTTPS، ويُحذف بعد مدة الاحتفاظ المتفق عليها في العقد."
                  )}
                </p>
                <p>
                  {L(
                    "Speakers are contracted and paid per accepted file. They see the script and their own recordings, not the client's identity or the wider dataset.",
                    "المتحدثون متعاقدون ويُدفع لهم لكل ملف مقبول. يرون النص وتسجيلاتهم فقط، لا هوية العميل ولا بقية البيانات."
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── QUOTE FORM ─── */}
      <section id="quote" className="border-b border-border bg-card scroll-mt-24">
        <div className="max-w-3xl mx-auto px-5 sm:px-6 lg:px-8 py-16">
          <h2 className="text-2xl sm:text-3xl text-foreground">{L("Request a quote", "اطلب عرض سعر")}</h2>
          <p className="mt-3 text-muted-foreground">
            {L(
              "Tell us what you need and we will reply with a price and a timeline, usually within one working day.",
              "قول لنا محتاج إيه وهنرد عليك بالسعر والجدول الزمني، عادةً خلال يوم عمل واحد."
            )}
          </p>
          <div className="mt-8">
            <QuoteRequestForm />
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            {L("Prefer email?", "تفضّل الإيميل؟")}{" "}
            <a href={quoteHref} className="font-medium text-primary-text hover:underline" dir="ltr">
              info@shehab-tech.com
            </a>
          </p>
        </div>
      </section>

      {/* ─── CONTACT ─── */}
      <section className="bg-card">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-[1fr_1fr] gap-10 lg:gap-16 items-start">
            <div>
              <h2 className="text-2xl sm:text-3xl text-foreground">{L("Talk to us", "تواصل معنا")}</h2>
              <p className="mt-3 text-muted-foreground">
                {L(
                  "One person answers: Abdallah Shehab, founder. Email or WhatsApp, whichever you prefer.",
                  "شخص واحد يرد عليك: عبدالله شهاب، المؤسس. إيميل أو واتساب، كما تفضّل."
                )}
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <a href="https://wa.me/201026744042" target="_blank" rel="noopener noreferrer" className="btn-primary">
                  <Phone className="w-4 h-4" strokeWidth={1.5} /> {L("Message on WhatsApp", "راسل على واتساب")}
                </a>
                <a href="mailto:info@shehab-tech.com" className="btn-secondary">
                  <Mail className="w-4 h-4" strokeWidth={1.5} /> {L("Send an email", "أرسل إيميل")}
                </a>
              </div>
            </div>

            <div className="border-t border-border pt-6 lg:border-t-0 lg:border-s lg:ps-8 text-sm">
              <dl className="space-y-4">
                <div>
                  <dt className="text-muted-foreground">{L("Email", "البريد الإلكتروني")}</dt>
                  <dd className="mt-1 font-medium text-foreground" dir="ltr">info@shehab-tech.com</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{L("WhatsApp / phone", "واتساب / هاتف")}</dt>
                  <dd className="mt-1 font-medium text-foreground" dir="ltr">+20 1026 744 042</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{L("LinkedIn", "لينكدإن")}</dt>
                  <dd className="mt-1">
                    <a
                      href="https://www.linkedin.com/in/abdallah-shehab"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-primary-text hover:underline"
                      dir="ltr"
                    >
                      <Globe2 className="w-4 h-4" strokeWidth={1.5} /> abdallah-shehab
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{L("WeChat", "ويتشات")}</dt>
                  <dd className="mt-1 font-medium text-foreground" dir="ltr">AS01026744042</dd>
                </div>
              </dl>

              <div className="mt-8 border-t border-border pt-6">
                <p className="text-muted-foreground">
                  {L("Looking for work as a speaker?", "تبحث عن عمل كمتحدث؟")}
                </p>
                <Link href="/register" className="mt-3 inline-flex items-center gap-1.5 font-medium text-primary-text hover:underline">
                  {L("Register as a language expert", "سجل كخبير لغة")} <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
