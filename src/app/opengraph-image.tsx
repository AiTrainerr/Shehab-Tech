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
          background: "linear-gradient(135deg, #1e1b4b 0%, #4f46e5 100%)",
          color: "white",
        }}
      >
        <div style={{ fontSize: 40, letterSpacing: 8, opacity: 0.85 }}>SHEHAB TECH</div>
        <div style={{ fontSize: 84, fontWeight: 800, marginTop: 24, lineHeight: 1.05 }}>
          Data Collection & AI Solutions
        </div>
        <div style={{ fontSize: 36, marginTop: 28, opacity: 0.9 }}>
          Multilingual audio, transcription and annotation for AI teams
        </div>
      </div>
    ),
    { ...size }
  )
}
