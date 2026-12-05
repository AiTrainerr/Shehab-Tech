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
    // No audioId on the sentence: fall back to the padded order (092, 093 ...) so the name
    // stays meaningful and unique per sentence. Rendering "NA" here produced hundreds of
    // identical names ("..._2017_NA", "..._2017_NA_1", ...) and the counter suffix was
    // mistaken for the sentence number.
    .replace(/\[audioId\]/g, p.audioId || paddedOrder)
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

// Folder names keep spaces (as the ZIP download always did); only bad characters are cleaned.
export function finalizeFolder(name: string): string {
  return name
    .replace(/[\/\\:\*\?"<>\|]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .trim()
}

export type PersonForNames = {
  speakerCode?: string | null
  firstName?: string | null
  lastName?: string | null
  gender?: string | null
  age?: number | string | null
}
export type ProjectForNames = {
  customFileNaming?: string | null
  zipNamingRule?: string | null
  namingRule?: string | null
  audioFormat?: string | null
}
export type SentenceForNames = { order: number; audioId?: string | null; text?: string | null }

// Single source of truth for ZIP folder + file names. Used by the ZIP download and by the
// Excel "Files by person" sheet so the two always agree.
export function buildPersonNames(
  project: ProjectForNames,
  person: PersonForNames,
  sentences: SentenceForNames[],
  targetFormat?: string
): { folder: string; files: string[] } {
  const code = person.speakerCode && person.speakerCode !== "G_PENDING" ? person.speakerCode : ""
  const g = genderForName(person.gender)
  const ageStr = person.age ? String(person.age) : ""
  const base: NameParts = {
    speakerCode: code,
    firstName: person.firstName,
    lastName: person.lastName,
    gender: g,
    rawGender: person.gender,
    age: ageStr,
  }

  let zipRule = project.zipNamingRule || "FULL"
  if (zipRule === "FULL") zipRule = "[speakerCode]_[firstName]_[lastName]_[gender]_[age]"
  else if (zipRule === "ANONYMOUS") zipRule = "[speakerCode]_[gender]_[age]"
  else if (zipRule === "SPEAKER_ONLY") zipRule = code ? "[speakerCode]" : "[firstName]_[lastName]"
  let folder = finalizeFolder(fillTemplate(zipRule, base))
  if (!folder) {
    folder = `${person.firstName || "User"}_${person.lastName || "Member"}`
      .replace(/[\/\\:\*\?"<>\|]/g, "_")
      .replace(/_+/g, "_")
  }

  const ext = (targetFormat || project.audioFormat || "WAV").toLowerCase()
  const used = new Set<string>()
  const unique = (baseName: string) => {
    let candidate = `${baseName}.${ext}`
    let n = 1
    while (used.has(candidate.toLowerCase())) {
      candidate = `${baseName}_${n}.${ext}`
      n++
    }
    used.add(candidate.toLowerCase())
    return candidate
  }

  const files = sentences.map((s) => {
    const padded = String(s.order).padStart(3, "0")
    if (project.customFileNaming) {
      let name = finalizeName(fillTemplate(project.customFileNaming, { ...base, audioId: s.audioId, order: s.order, text: s.text }))
      if (!name) name = s.audioId || padded
      return unique(name)
    }
    if (s.audioId) return unique(s.audioId)
    if (project.namingRule === "TEXT") return unique(cleanName(s.text || "").slice(0, 80))
    return `${padded}.${ext}`
  })
  return { folder, files }
}
