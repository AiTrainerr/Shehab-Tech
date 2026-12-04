// Shared naming helpers for project file / folder names.
// Templates are free text: any fixed words, in any order, plus variables like [speakerCode].
// Optional control token [start:2006] sets the first speaker code of the project (it is
// removed from every name). It lives in the template so no database change is needed.

const START_TOKEN = /\[start:\s*(\d+)\s*\]/i

export function extractStartCode(...templates: (string | null | undefined)[]): number | null {
  for (const t of templates) {
    const m = t ? t.match(START_TOKEN) : null
    if (m) return parseInt(m[1], 10)
  }
  return null
}

export function stripControlTokens(template: string): string {
  return template.replace(new RegExp(START_TOKEN.source, "gi"), "")
}

export function genderLetter(gender?: string | null): string {
  if (!gender) return ""
  const g = gender.toLowerCase()
  if (g === "male" || g === "ذكر" || g === "m") return "M"
  if (g === "female" || g === "أنثى" || g === "انثى" || g === "f") return "F"
  return ""
}

// "Hi Bixby, play music" -> "HiBixby"; "Hi Samsung" -> "HiSamsung". Empty if the text has no wake word.
export function wakeWordFromText(text?: string | null): string {
  const m = (text || "").trim().match(/^(hi|hey|ok|okay)[\s_-]+([A-Za-z]+)/i)
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : ""
}

export function cleanName(text: string): string {
  return text.trim().replace(/[\/\\:\*\?"<>\|]/g, "_").replace(/\s+/g, "_")
}

export type NameParts = {
  speakerCode?: string | null
  firstName?: string | null
  lastName?: string | null
  gender?: string | null // as shown in names ("male"/"female"/raw)
  rawGender?: string | null // as stored on the user
  age?: string | number | null
  audioId?: string | null
  order?: number
  text?: string | null
}

// Fills a template with the person / sentence values.
export function fillTemplate(template: string, p: NameParts): string {
  const paddedOrder = String(p.order ?? 0).padStart(3, "0")
  return stripControlTokens(template)
    .replace(/\[speakerCode\]/g, p.speakerCode || "")
    .replace(/\[firstName\]/g, p.firstName || "")
    .replace(/\[lastName\]/g, p.lastName || "")
    .replace(/\[wakeWord\]/g, wakeWordFromText(p.text))
    .replace(/\[audioId\]/g, p.audioId || "NA")
    .replace(/\[genderLetter\]/g, genderLetter(p.rawGender ?? p.gender))
    .replace(/\[gender\]/g, p.gender || "")
    .replace(/\[age\]/g, p.age ? String(p.age) : "")
    .replace(/\[order\]/g, paddedOrder)
    .replace(/\[text\]/g, cleanName(p.text || "").slice(0, 30))
}

export function finalizeName(name: string): string {
  return cleanName(name).replace(/_+/g, "_").replace(/^_|_$/g, "")
}

// Display value used for [gender] in names (kept as before).
export function genderForName(gender?: string | null): string {
  if (!gender) return ""
  const g = gender.toLowerCase()
  if (g === "male" || g === "ذكر") return "male"
  if (g === "female" || g === "أنثى" || g === "انثى") return "female"
  return gender
}
