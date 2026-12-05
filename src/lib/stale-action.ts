// Detects the Next.js error you get when an open page is older than the deployment
// that is now serving it: its Server Action IDs no longer exist on the server.
// The user sees it as "Server Action ... was not found on the server".
export function isStaleServerActionError(message?: string | null): boolean {
  if (!message) return false
  return /was not found on the server|Failed to find Server Action/i.test(message)
}
