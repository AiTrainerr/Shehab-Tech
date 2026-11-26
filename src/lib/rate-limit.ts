/**
 * Lightweight, in-memory sliding window Rate Limiter.
 * Protects authentication endpoints and sensitive actions against brute-force and credential stuffing.
 */

interface RateLimitRecord {
  timestamps: number[]
}

const storage = new Map<string, RateLimitRecord>()

// Clean up stale entries every 5 minutes to prevent memory leaks
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now()
    for (const [key, record] of storage.entries()) {
      record.timestamps = record.timestamps.filter(ts => now - ts < 15 * 60 * 1000)
      if (record.timestamps.length === 0) {
        storage.delete(key)
      }
    }
  }, 5 * 60 * 1000)
}

export interface RateLimitOptions {
  intervalMs?: number  // Window duration in ms (default: 15 minutes)
  maxAttempts?: number // Max allowed hits in window (default: 5)
}

export interface RateLimitResult {
  success: boolean
  remaining: number
  retryAfterSeconds: number
}

/**
 * Checks if the given key has exceeded the rate limit.
 * If within limits, registers the hit and returns success: true.
 * If exceeded, returns success: false with retryAfterSeconds.
 */
export function checkRateLimit(
  key: string,
  options: RateLimitOptions = {}
): RateLimitResult {
  const intervalMs = options.intervalMs ?? 15 * 60 * 1000 // 15 mins default
  const maxAttempts = options.maxAttempts ?? 5            // 5 attempts default
  const now = Date.now()

  let record = storage.get(key)
  if (!record) {
    record = { timestamps: [] }
    storage.set(key, record)
  }

  // Filter timestamps within the current sliding window
  record.timestamps = record.timestamps.filter(ts => now - ts < intervalMs)

  if (record.timestamps.length >= maxAttempts) {
    const oldest = record.timestamps[0]
    const retryAfterMs = intervalMs - (now - oldest)
    const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000))

    return {
      success: false,
      remaining: 0,
      retryAfterSeconds,
    }
  }

  // Register hit
  record.timestamps.push(now)
  const remaining = maxAttempts - record.timestamps.length

  return {
    success: true,
    remaining,
    retryAfterSeconds: 0,
  }
}
