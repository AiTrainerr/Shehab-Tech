"use client"

import * as React from "react"
import { CheckCircle2, Loader2, Send } from "lucide-react"
import { useLanguage } from "@/lib/i18n/context"
import { submitQuoteRequest } from "@/app/actions/quote-requests"

// Public quote request form. Validation happens here and again on the server, and no
// answer ever blocks a person from sending: the only failure they can see is a real
// problem saving the request.

type Field = "company" | "email" | "languages" | "dataType" | "volume" | "deadline" | "notes"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function QuoteRequestForm() {
  const { locale } = useLanguage()
  const ar = locale === "ar"
  const L = (en: string, arText: string) => (ar ? arText : en)

  const [values, setValues] = React.useState<Record<Field, string>>({
    company: "",
    email: "",
    languages: "",
    dataType: "",
    volume: "",
    deadline: "",
    notes: "",
  })
  const [errors, setErrors] = React.useState<Partial<Record<Field, string>>>({})
  const [formError, setFormError] = React.useState<string | null>(null)
  const [sending, setSending] = React.useState(false)
  const [sent, setSent] = React.useState(false)

  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setValues(v => ({ ...v, [field]: e.target.value }))
    setErrors(err => ({ ...err, [field]: undefined }))
    setFormError(null)
  }

  const dataTypes = [
    { value: "audio", en: "Audio recording", ar: "تسجيل صوتي" },
    { value: "transcription", en: "Transcription", ar: "تفريغ صوتي" },
    { value: "annotation", en: "Annotation / labelling", ar: "توسيم البيانات" },
    { value: "other", en: "Something else", ar: "شيء آخر" },
  ]

  const validate = () => {
    const next: Partial<Record<Field, string>> = {}
    const required = L("This is required", "هذا الحقل مطلوب")
    if (!values.company.trim()) next.company = required
    if (!values.email.trim()) next.email = required
    else if (!EMAIL_RE.test(values.email.trim())) next.email = L("Enter a valid email address", "اكتب بريد إلكتروني صحيح")
    if (!values.languages.trim()) next.languages = required
    if (!values.dataType) next.dataType = required
    if (values.notes.length > 2000) next.notes = L("Please keep the notes under 2000 characters", "خلي الملاحظات أقل من 2000 حرف")
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    if (!validate()) return

    setSending(true)
    try {
      const formData = new FormData()
      Object.entries(values).forEach(([k, v]) => formData.append(k, v))
      const result = await submitQuoteRequest(formData)

      if (result.success) {
        setSent(true)
        return
      }

      if (result.code === "unavailable") {
        setFormError(
          L(
            "We could not save your request right now. Please try again in a moment, or email info@shehab-tech.com.",
            "تعذّر حفظ الطلب دلوقتي. جرّب تاني بعد لحظة، أو ابعت على info@shehab-tech.com."
          )
        )
        return
      }

      const fieldMessages: Partial<Record<Field, string>> = {}
      if (result.field === "email" && result.code === "email") {
        fieldMessages.email = L("Enter a valid email address", "اكتب بريد إلكتروني صحيح")
      } else if (result.field && result.code === "tooLong") {
        fieldMessages[result.field as Field] = L("This is too long", "الكلام ده طويل زيادة")
      } else if (result.field) {
        fieldMessages[result.field as Field] = L("This is required", "هذا الحقل مطلوب")
      }
      setErrors(fieldMessages)
    } catch {
      setFormError(
        L(
          "Something went wrong. Please try again, or email info@shehab-tech.com.",
          "حصلت مشكلة. جرّب تاني، أو ابعت على info@shehab-tech.com."
        )
      )
    } finally {
      setSending(false)
    }
  }

  const inputClass = (field: Field) =>
    `w-full px-4 py-3 rounded-xl bg-background border text-sm text-foreground placeholder:text-foreground/40 focus:outline-none focus:ring-2 transition-all ${
      errors[field] ? "border-red-500/60 focus:ring-red-500/30" : "border-border focus:ring-primary/30 focus:border-primary/50"
    }`

  if (sent) {
    return (
      <div className="bg-card border border-emerald-500/30 rounded-2xl p-8 text-center space-y-3">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <h3 className="text-xl font-black text-foreground">{L("Request sent", "تم إرسال الطلب")}</h3>
        <p className="text-sm text-foreground/70 max-w-md mx-auto">
          {L(
            "Thank you. We have your request and will reply to the email you gave us, usually within one working day.",
            "شكراً لك. وصلنا طلبك وهنرد على الإيميل اللي كتبته، عادةً خلال يوم عمل واحد."
          )}
        </p>
        <p className="text-xs text-foreground/50">
          {L("Need it faster? Email", "محتاج رد أسرع؟ ابعت على")}{" "}
          <a href="mailto:info@shehab-tech.com" className="text-primary font-bold hover:underline">info@shehab-tech.com</a>
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-4 text-start">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="quote-company" className="text-xs font-bold text-foreground/70">{L("Company name", "اسم الشركة")} *</label>
          <input id="quote-company" name="company" value={values.company} onChange={set("company")} className={inputClass("company")} placeholder={L("Acme AI Labs", "شركة ...")} maxLength={200} />
          {errors.company && <p className="text-[11px] text-red-500">{errors.company}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="quote-email" className="text-xs font-bold text-foreground/70">{L("Contact email", "إيميل التواصل")} *</label>
          <input id="quote-email" name="email" type="email" dir="ltr" value={values.email} onChange={set("email")} className={inputClass("email")} placeholder="you@company.com" maxLength={200} />
          {errors.email && <p className="text-[11px] text-red-500">{errors.email}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="quote-languages" className="text-xs font-bold text-foreground/70">{L("Languages needed", "اللغات المطلوبة")} *</label>
          <input id="quote-languages" name="languages" value={values.languages} onChange={set("languages")} className={inputClass("languages")} placeholder={L("Arabic (Egypt), English", "عربي (مصر)، إنجليزي")} maxLength={200} />
          {errors.languages && <p className="text-[11px] text-red-500">{errors.languages}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="quote-type" className="text-xs font-bold text-foreground/70">{L("Data type", "نوع البيانات")} *</label>
          <select id="quote-type" name="dataType" value={values.dataType} onChange={set("dataType")} className={inputClass("dataType")}>
            <option value="">{L("Choose one", "اختر")}</option>
            {dataTypes.map(t => (
              <option key={t.value} value={t.value}>{ar ? t.ar : t.en}</option>
            ))}
          </select>
          {errors.dataType && <p className="text-[11px] text-red-500">{errors.dataType}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="quote-volume" className="text-xs font-bold text-foreground/70">{L("Approximate volume", "الحجم التقريبي")}</label>
          <input id="quote-volume" name="volume" value={values.volume} onChange={set("volume")} className={inputClass("volume")} placeholder={L("e.g. 5,000 recordings or 40 hours", "مثال: 5000 تسجيل أو 40 ساعة")} maxLength={200} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="quote-deadline" className="text-xs font-bold text-foreground/70">{L("Deadline", "الموعد النهائي")}</label>
          <input id="quote-deadline" name="deadline" type="date" value={values.deadline} onChange={set("deadline")} className={inputClass("deadline")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="quote-notes" className="text-xs font-bold text-foreground/70">{L("Anything else", "أي تفاصيل إضافية")}</label>
        <textarea id="quote-notes" name="notes" value={values.notes} onChange={set("notes")} rows={4} className={inputClass("notes")} placeholder={L("Speakers, accents, quality requirements, timeline...", "المتحدثين، اللهجات، متطلبات الجودة، الجدول الزمني...")} maxLength={2000} />
        {errors.notes && <p className="text-[11px] text-red-500">{errors.notes}</p>}
      </div>

      {formError && (
        <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">{formError}</p>
      )}

      <button type="submit" disabled={sending} className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-sm disabled:opacity-60">
        {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        {sending ? L("Sending...", "جاري الإرسال...") : L("Send request", "أرسل الطلب")}
      </button>

      <p className="text-[11px] text-foreground/45">
        {L("Prefer email? Write to ", "تفضل الإيميل؟ ابعت على ")}
        <a href="mailto:info@shehab-tech.com" className="text-primary hover:underline">info@shehab-tech.com</a>
      </p>
    </form>
  )
}
