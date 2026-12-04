"use client"

import * as React from "react"

// Starting point only: fills the two free-text naming boxes. Everything stays editable.
export function NamingPresetBuilder({ onApply }: { onApply: (fileTemplate: string, folderTemplate: string) => void }) {
  const [locale, setLocale] = React.useState("")
  const [region, setRegion] = React.useState("")
  const [fixedWord, setFixedWord] = React.useState("minor")
  const [wakeWord, setWakeWord] = React.useState("")
  const [startCode, setStartCode] = React.useState("")

  const apply = () => {
    const head = [locale.trim(), "[genderLetter]", fixedWord.trim(), region.trim()].filter(Boolean)
    const fileParts = [...head, (wakeWord.trim() || "[wakeWord]"), "[speakerCode]", "[order]"].filter(Boolean)
    const folderParts = [...head, "[speakerCode]"].filter(Boolean)
    const start = /^\d+$/.test(startCode.trim()) ? `[start:${startCode.trim()}]` : ""
    onApply(fileParts.join("_") + start, folderParts.join("_"))
  }

  const input = "px-3 py-2 rounded-lg bg-background border border-border outline-none text-sm font-mono text-left w-full"
  return (
    <div className="p-4 rounded-xl border border-dashed border-primary/40 bg-primary/5 space-y-3" dir="rtl">
      <p className="text-xs font-bold">قالب جاهز (نقطة بداية فقط، تقدر تعدل أي حاجة بعد كده)</p>
      <p className="text-[11px] text-foreground/70" dir="rtl">
        مثال الناتج: ملف <span dir="ltr" className="font-mono">ar-SA_F_minor_HiBixby_2006_001</span> داخل فولدر <span dir="ltr" className="font-mono">ar-SA_F_minor_2006</span>. كل الخانات اختيارية.
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2" dir="ltr">
        <input className={input} placeholder="Locale (ar-SA)" value={locale} onChange={e => setLocale(e.target.value)} />
        <input className={input} placeholder="Fixed word (minor)" value={fixedWord} onChange={e => setFixedWord(e.target.value)} />
        <input className={input} placeholder="Region (optional)" value={region} onChange={e => setRegion(e.target.value)} />
        <input className={input} placeholder="Wake word (empty = from sentence)" value={wakeWord} onChange={e => setWakeWord(e.target.value)} />
        <input className={input} placeholder="First speaker code (2006)" value={startCode} onChange={e => setStartCode(e.target.value)} inputMode="numeric" />
      </div>
      <button type="button" onClick={apply} className="px-4 py-2 text-xs font-bold bg-primary text-primary-foreground rounded-lg hover:opacity-90">
        املأ التسمية بالقالب
      </button>
    </div>
  )
}
