// Where a recording is stored in Cloudinary and what it is called.
// Shared by the old server-side upload path and by the signed direct upload
// (browser -> Cloudinary), so both produce identical names and folders.

export type UploadTargetUser = {
  id: string
  firstName: string | null
  lastName: string | null
  age: number | null
  gender: string | null
}
export type UploadTargetSentence = {
  order: number
  audioId: string | null
  project: { customFileNaming: string | null }
}

export function buildUploadTarget(args: {
  user: UploadTargetUser
  sentence: UploadTargetSentence
  speakerCode: string | null
  ext: string
}): { folderName: string; filename: string; publicId: string } {
  const { user, sentence, speakerCode, ext } = args
  const ageStr = user.age ? user.age.toString() : 'N-A'
  const genderStr = user.gender ? user.gender : 'N-A'
  const folderName = `shehab-tech/recordings/${user.id}_${user.firstName}_${user.lastName}_${ageStr}_${genderStr}`

  const paddedOrder = String(sentence.order).padStart(3, '0')
  const sentenceIdString = sentence.audioId ? sentence.audioId : `Sentence_${sentence.order}`

  // Templates that use the download-only tokens ([genderLetter], [wakeWord], [start:N]) are for
  // ZIP/export names only. For those, upload keeps the default storage name as before.
  const customFileNaming = sentence.project.customFileNaming || ""
  const downloadOnlyNaming = /\[(genderLetter|wakeWord|start:)/i.test(customFileNaming)

  let filename = ""
  if (customFileNaming && !downloadOnlyNaming) {
    let customName = customFileNaming
      .replace(/\[speakerCode\]/g, speakerCode || "UNKNOWN")
      .replace(/\[audioId\]/g, sentence.audioId || paddedOrder)
      .replace(/\[gender\]/g, user.gender === "MALE" ? "Male" : user.gender === "FEMALE" ? "Female" : "Unknown")
      .replace(/\[age\]/g, ageStr)
      .replace(/\[order\]/g, paddedOrder)

    // SAFEGUARD: If the user's custom name does NOT include any unique identifier per sentence
    // (like order or audioId), they will overwrite each other. Force append the order to prevent this.
    if (!customFileNaming.includes('[audioId]') && !customFileNaming.includes('[order]')) {
      customName = `${customName}_${sentenceIdString}`
    }

    filename = `${customName}.${ext}`
  } else {
    filename = `${user.firstName}_${user.lastName || ''}_${sentenceIdString}.${ext}`
  }

  return { folderName, filename, publicId: `${folderName}/${filename}` }
}

// Picks the storage extension from the browser's MIME type, matching the existing upload path.
export function extForMimeType(mimeType: string): string {
  if (mimeType.includes("mp4")) return "m4a"
  if (mimeType.includes("wav")) return "wav"
  if (mimeType.includes("ogg")) return "ogg"
  return "weba"
}
