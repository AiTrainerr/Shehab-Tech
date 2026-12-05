"use client"

import * as React from "react"
import { sha256Hex } from "@/lib/sha256"

// Small self-hosted bot check. The server hands out a signed challenge; the browser
// finds a number whose SHA-256 with that challenge has a few leading zero bits. It runs
// in the background while the person types, so a slow phone never waits for it.
type Challenge = { challenge: string; ts: number; sig: string; difficulty: number; disabled?: boolean }

export type BotCheckValues = { challenge: string; ts: string; sig: string; solution: string }

function leadingZeroBits(bytes: Uint8Array) {
  let bits = 0
  for (const b of bytes) {
    if (b === 0) {
      bits += 8
      continue
    }
    bits += Math.clz32(b) - 24
    break
  }
  return bits
}

function leadingZeroBitsHex(hex: string) {
  let bits = 0
  for (let i = 0; i < hex.length; i += 2) {
    const byte = parseInt(hex.slice(i, i + 2), 16)
    if (byte === 0) {
      bits += 8
      continue
    }
    bits += Math.clz32(byte) - 24
    break
  }
  return bits
}

async function solve(challenge: string, difficulty: number): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const encoder = new TextEncoder()
    for (let n = 0; n < 5_000_000; n++) {
      const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`${challenge}:${n}`))
      if (leadingZeroBits(new Uint8Array(digest)) >= difficulty) return String(n)
      // Yield now and then so the page stays responsive while this runs.
      if ((n & 255) === 0) await new Promise((r) => setTimeout(r, 0))
    }
    throw new Error("bot-check: no solution")
  }
  // Very old browser without Web Crypto: same hash, computed in plain JavaScript.
  for (let n = 0; n < 5_000_000; n++) {
    if (leadingZeroBitsHex(sha256Hex(`${challenge}:${n}`)) >= difficulty) return String(n)
    if ((n & 511) === 0) await new Promise((r) => setTimeout(r, 0))
  }
  throw new Error("bot-check: no solution")
}

export function useBotCheck() {
  const [values, setValues] = React.useState<BotCheckValues | null>(null)
  const [status, setStatus] = React.useState<"idle" | "solving" | "ready" | "error">("idle")
  const pending = React.useRef<Promise<void> | null>(null)

  const prepare = React.useCallback(() => {
    const run = (async () => {
      setValues(null)
      setStatus("solving")
      try {
        const res = await fetch("/api/auth/challenge", { cache: "no-store" })
        const data = (await res.json()) as Challenge
        if (!data || data.disabled || !data.challenge) {
          setStatus("ready")
          return
        }
        const solution = await solve(data.challenge, data.difficulty)
        setValues({ challenge: data.challenge, ts: String(data.ts), sig: data.sig, solution })
        setStatus("ready")
      } catch {
        setStatus("error")
      }
    })()
    pending.current = run
    return run
  }, [])

  React.useEffect(() => {
    void prepare()
  }, [prepare])

  // Called on submit: normally already done, because solving started when the page opened.
  const waitUntilReady = React.useCallback(
    async (timeoutMs = 15000) => {
      if (status === "ready" || status === "error") return
      const p = pending.current
      if (!p) return
      await Promise.race([p, new Promise((r) => setTimeout(r, timeoutMs))])
    },
    [status]
  )

  return { status, values, prepare, waitUntilReady }
}

// Renders the hidden fields the server action verifies, plus a honeypot a person never
// sees. Nothing is rendered when the check is disabled or not solved yet.
export function BotCheckFields({ values }: { values: BotCheckValues | null }) {
  return (
    <>
      {values && (
        <>
          <input type="hidden" name="challenge" value={values.challenge} readOnly />
          <input type="hidden" name="ts" value={values.ts} readOnly />
          <input type="hidden" name="sig" value={values.sig} readOnly />
          <input type="hidden" name="solution" value={values.solution} readOnly />
        </>
      )}
      <input
        type="text"
        name="botcheck_hp"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
        defaultValue=""
      />
    </>
  )
}
