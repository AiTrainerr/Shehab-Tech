// Cloudinary delivery URL for a recording, rewritten to the project's target format and
// sample rate. Shared by the ZIP download and the Drive export so both deliver the same
// bytes under the same names.
export function getTransformedCloudinaryUrl(url: string, format: string, sampleRate?: number) {
  let transformedUrl = url

  // 1. Change extension at the end of the URL to match the target format
  const targetExt = format.toLowerCase()
  const lastDotIdx = transformedUrl.lastIndexOf(".")
  if (lastDotIdx !== -1) {
    transformedUrl = transformedUrl.substring(0, lastDotIdx) + "." + targetExt
  }

  // 2. Remove any existing af_xxx/ or ar_xxx/ transformation right after /upload/
  transformedUrl = transformedUrl.replace(/\/upload\/(af_\d+|ar_\d+)\//, "/upload/")

  // 3. Insert the new audio frequency transformation if sampleRate is provided
  if (sampleRate) {
    const uploadPattern = "/upload/"
    const uploadIdx = transformedUrl.indexOf(uploadPattern)
    if (uploadIdx !== -1) {
      const insertionPoint = uploadIdx + uploadPattern.length
      transformedUrl =
        transformedUrl.substring(0, insertionPoint) +
        `af_${sampleRate}/` +
        transformedUrl.substring(insertionPoint)
    }
  }

  return transformedUrl
}
