import { ImageResponse } from "next/og"

export const alt = "SHEHAB TECH | AI Data Collection & Multilingual Solutions"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#f7f6f3",
          color: "#111417",
        }}
      >
        <div style={{ fontSize: 40, letterSpacing: 8, color: "#c2571a" }}>SHEHAB TECH</div>
        <div style={{ fontSize: 84, fontWeight: 700, marginTop: 24, lineHeight: 1.05 }}>
          Data Collection & AI Solutions
        </div>
        <div style={{ fontSize: 36, marginTop: 28, color: "#5c6063" }}>
          Multilingual audio, transcription and annotation for AI teams
        </div>
      </div>
    ),
    { ...size }
  )
}
