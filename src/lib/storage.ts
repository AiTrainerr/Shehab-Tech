import { createClientServer } from "./supabase"
import { getAdminClient } from "./supabase-admin"

const PRIVATE_BUCKET = 'id_documents'

export async function uploadToSupabase(file: File, folder: string = 'general'): Promise<string> {
  const supabase = await createClientServer()
  
  // Create a unique file path
  const fileExt = file.name.split('.').pop()
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`
  const filePath = `${folder}/${fileName}`

  // In Next.js Server Actions, it's safer to upload as ArrayBuffer
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // Upload the file
  let { data, error } = await supabase.storage
    .from('uploads')
    .upload(filePath, buffer, {
      contentType: file.type || 'image/jpeg',
      upsert: true
    })

  // If the bucket does not exist, try to create it and retry upload
  if (error && error.message.includes("Bucket not found")) {
    console.log("Bucket 'uploads' not found. Creating it automatically...")
    await supabase.storage.createBucket('uploads', { public: true })
    
    // Retry upload
    const retryRes = await supabase.storage
      .from('uploads')
      .upload(filePath, buffer, {
        contentType: file.type || 'image/jpeg',
        upsert: true
      })
    
    data = retryRes.data
    error = retryRes.error
  }

  if (error) {
    console.error("Supabase Storage Error:", error)
    throw new Error(`Failed to upload file: ${error.message}`)
  }

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('uploads')
    .getPublicUrl(filePath)

  return publicUrl
}

/**
 * Upload sensitive verification documents (ID Card, Selfie) to a non-public bucket.
 * Access is restricted to server-side signed URLs with time-limited expiration.
 */
export async function uploadPrivateDocument(file: File, folder: string = 'verification'): Promise<string> {
  const adminClient = getAdminClient()
  const client = adminClient || (await createClientServer())

  const fileExt = file.name.split('.').pop() || 'jpg'
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`
  const filePath = `${folder}/${fileName}`

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // Ensure private bucket exists
  if (adminClient) {
    try {
      const { data: buckets } = await adminClient.storage.listBuckets()
      const exists = buckets?.some(b => b.name === PRIVATE_BUCKET)
      if (!exists) {
        await adminClient.storage.createBucket(PRIVATE_BUCKET, { public: false })
      }
    } catch (e) {
      // Ignored if already created
    }
  }

  let { error } = await client.storage
    .from(PRIVATE_BUCKET)
    .upload(filePath, buffer, {
      contentType: file.type || 'image/jpeg',
      upsert: true
    })

  if (error && error.message.includes("Bucket not found") && adminClient) {
    await adminClient.storage.createBucket(PRIVATE_BUCKET, { public: false })
    const retry = await client.storage
      .from(PRIVATE_BUCKET)
      .upload(filePath, buffer, {
        contentType: file.type || 'image/jpeg',
        upsert: true
      })
    error = retry.error
  }

  if (error) {
    console.error("Private Document Storage Error:", error)
    throw new Error(`Failed to upload private document: ${error.message}`)
  }

  // Return private storage protocol URI
  return `private://${PRIVATE_BUCKET}/${filePath}`
}

/**
 * Generate a short-lived signed URL (default: 15 minutes) for a private document.
 * Must only be called on the server after verifying the user's role/session!
 */
export async function getSignedDocumentUrl(pathOrUrl: string | null | undefined, expiresInSeconds: number = 900): Promise<string | null> {
  if (!pathOrUrl) return null

  // If it's a legacy public URL, return as-is
  if (!pathOrUrl.startsWith("private://")) {
    return pathOrUrl
  }

  const match = pathOrUrl.match(/^private:\/\/([^/]+)\/(.+)$/)
  if (!match) return pathOrUrl

  const [, bucket, filePath] = match
  const adminClient = getAdminClient()
  const client = adminClient || (await createClientServer())

  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(filePath, expiresInSeconds)

  if (error || !data?.signedUrl) {
    console.error("Failed to generate signed document URL:", error)
    return null
  }

  return data.signedUrl
}

