"use client"

import * as React from "react"
import { Mic, Check, Download, AlertTriangle, Play, Square, RotateCcw, Loader2, ShieldAlert, ChevronLeft, ChevronRight, UploadCloud, Volume2, Lock, X, Send } from "lucide-react"
import { AudioWaveformVisualizer } from "@/components/audio-waveform-visualizer"
// @ts-ignore
import fixWebmDuration from "fix-webm-duration"
import { finalizeVoiceRecording, submitAllRecordings, generateProjectZipUrl } from "@/app/actions/recordings"
import { isStaleServerActionError } from "@/lib/stale-action"

type Sentence = {
  id: string
  text: string
  order: number
  audioId?: string
  speed?: string
  note?: string
  recordings: { fileUrl: string; expiresAt: Date; status?: string; rejectionReason?: string | null }[]
}

interface VoiceRecorderProps {
  projectId: string
  speakerCode?: string
  applicationStatus: string
  audioFormat: string
  sampleRate: number
  bitDepth: number
  channels: string
  minDuration: number | null
  maxDuration: number | null
  enableNoiseCancellation?: boolean
  sentences: Sentence[]
}

export function VoiceRecorder({
  projectId,
  speakerCode,
  applicationStatus,
  audioFormat,
  sampleRate,
  bitDepth,
  channels,
  minDuration,
  maxDuration,
  enableNoiseCancellation = false,
  sentences
}: VoiceRecorderProps) {
  // Start at the first sentence that is not yet successfully recorded, or 0
  const [currentIndex, setCurrentIndex] = React.useState<number>(() => {
    const firstPendingIdx = sentences.findIndex(s => !s.recordings[0] || s.recordings[0].status === "REJECTED" || s.recordings[0].status === "NEED_RE_RECORD")
    return firstPendingIdx !== -1 ? firstPendingIdx : 0
  })

  // Noise Test States
  const [isNoiseTestPassed, setIsNoiseTestPassed] = React.useState(!enableNoiseCancellation)
  const [isNoiseTesting, setIsNoiseTesting] = React.useState(false)
  const [noiseTestWarning, setNoiseTestWarning] = React.useState<string | null>(null)

  const [recordingId, setRecordingId] = React.useState<string | null>(null)
  const [playingUrl, setPlayingUrl] = React.useState<string | null>(null)
  const [uploading, setUploading] = React.useState<string | null>(null)
  const [isSubmittingAll, setIsSubmittingAll] = React.useState(false)
  const [submittedAll, setSubmittedAll] = React.useState(false)
  const [zipUrl, setZipUrl] = React.useState<string | null>(null)

  // Local unsaved recording states
  const [localAudioBlob, setLocalAudioBlob] = React.useState<Blob | null>(null)
  const [localAudioUrl, setLocalAudioUrl] = React.useState<string | null>(null)

  // Recording stats & indicators
  const [recordingTime, setRecordingTime] = React.useState<number>(0)
  const [volumeLevel, setVolumeLevel] = React.useState<number>(0)
  const [activeStream, setActiveStream] = React.useState<MediaStream | null>(null)

  // Database saved recordings map
  const [recordedMap, setRecordedMap] = React.useState<Record<string, { url: string; status?: string; reason?: string | null }>>(() => {
    const map: Record<string, { url: string; status?: string; reason?: string | null }> = {}
    sentences.forEach(s => {
      if (s.recordings[0]) {
        map[s.id] = {
          url: s.recordings[0].fileUrl,
          status: s.recordings[0].status,
          reason: s.recordings[0].rejectionReason
        }
      }
    })
    return map
  })

  const [downloading, setDownloading] = React.useState(false)

  // Refs
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null)
  const chunksRef = React.useRef<Blob[]>([])
  const audioRef = React.useRef<HTMLAudioElement | null>(null)
  const timerIntervalRef = React.useRef<NodeJS.Timeout | null>(null)
  const audioContextRef = React.useRef<AudioContext | null>(null)
  const analyserRef = React.useRef<AnalyserNode | null>(null)
  const animationFrameRef = React.useRef<number | null>(null)
  // Guards against double-start (double tap / tap while the mic permission is pending)
  const isStartingRef = React.useRef(false)
  const heardSoundRef = React.useRef(false)
  const autoStopRef = React.useRef<NodeJS.Timeout | null>(null)
  const [silentWarning, setSilentWarning] = React.useState(false)
  const AUTO_STOP_SECONDS = maxDuration && maxDuration > 0 ? maxDuration + 2 : 45

  const activeSentence = sentences[currentIndex]
  const savedRecord = recordedMap[activeSentence.id]

  const totalRecorded = Object.values(recordedMap).filter(r => r.status !== "REJECTED" && r.status !== "NEED_RE_RECORD").length
  const totalSentences = sentences.length
  const allDone = totalRecorded === totalSentences

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
      if (autoStopRef.current) clearTimeout(autoStopRef.current)
      try {
        const rec = mediaRecorderRef.current
        if (rec && rec.state !== "inactive") {
          rec.onstop = null
          rec.stop()
          rec.stream.getTracks().forEach(t => t.stop())
        }
      } catch (e) {}
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current)
      if (audioContextRef.current) audioContextRef.current.close()
    }
  }, [])

  // Warn when the mic seems silent for a while during recording
  React.useEffect(() => {
    if (!recordingId) { setSilentWarning(false); return }
    heardSoundRef.current = false
    // About 3s of silence before and after the sentence is expected, so only warn if
    // no sound at all was heard during the first 10 seconds.
    const t = setTimeout(() => { if (!heardSoundRef.current) setSilentWarning(true) }, 10000)
    return () => clearTimeout(t)
  }, [recordingId])
  React.useEffect(() => {
    if (volumeLevel >= 8) {
      heardSoundRef.current = true
      if (silentWarning) setSilentWarning(false)
    }
  }, [volumeLevel, silentWarning])

  // Clear local recording state if user changes sentence without saving
  React.useEffect(() => {
    if (localAudioUrl) {
      URL.revokeObjectURL(localAudioUrl)
    }
    setLocalAudioBlob(null)
    setLocalAudioUrl(null)
    setRecordingTime(0)
    setVolumeLevel(0)
    chunksRef.current = []
    if (playingUrl) setPlayingUrl(null)
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
  }, [currentIndex])

  const runNoiseTest = async () => {
    setIsNoiseTesting(true)
    setNoiseTestWarning(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: false, echoCancellation: false } })
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext
      const audioCtx = new AudioContext()
      const source = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 2048
      source.connect(analyser)
      
      const bufferLength = analyser.frequencyBinCount
      const dataArray = new Float32Array(bufferLength)
      
      let sumRms = 0
      let samples = 0

      // Listen for 3 seconds
      const testDuration = 3000
      const startTime = Date.now()

      const checkAudio = () => {
        if (Date.now() - startTime > testDuration) {
          const avgRms = sumRms / samples
          // A completely arbitrary threshold: ~0.05 is often noticeable background noise
          // but varies heavily by mic gain. 0.05 is a safe starting point.
          if (avgRms > 0.05) {
            setNoiseTestWarning("Background noise is too high. Please move to a quieter environment to avoid rejection.")
          } else {
            setIsNoiseTestPassed(true)
          }
          
          stream.getTracks().forEach(t => t.stop())
          audioCtx.close()
          setIsNoiseTesting(false)
          return
        }

        analyser.getFloatTimeDomainData(dataArray)
        let sumSq = 0
        for (let i = 0; i < bufferLength; i++) {
          sumSq += dataArray[i] * dataArray[i]
        }
        const rms = Math.sqrt(sumSq / bufferLength)
        sumRms += rms
        samples++
        
        requestAnimationFrame(checkAudio)
      }
      
      checkAudio()
    } catch (err: any) {
      console.error("Noise test failed", err)
      setNoiseTestWarning("Microphone access failed. Please allow microphone permissions.")
      setIsNoiseTesting(false)
    }
  }

  const startRecording = async (sentenceId: string) => {
    // Ignore a second start while one is starting or already recording
    if (isStartingRef.current || (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording")) return
    isStartingRef.current = true
    // Always clear any leftover timer before starting a new one
    if (timerIntervalRef.current) { clearInterval(timerIntervalRef.current); timerIntervalRef.current = null }
    if (autoStopRef.current) { clearTimeout(autoStopRef.current); autoStopRef.current = null }
    setSilentWarning(false)
    // Clear any previous unsaved local recordings
    if (localAudioUrl) {
      URL.revokeObjectURL(localAudioUrl)
    }
    setLocalAudioBlob(null)
    setLocalAudioUrl(null)
    setRecordingTime(0)
    setVolumeLevel(0)
    chunksRef.current = []

    try {
      // iOS Safari fallback chain: try strict constraints first, fall back to basic if OverconstrainedError
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            noiseSuppression: !!enableNoiseCancellation,
            echoCancellation: false,
            autoGainControl: false,
            sampleRate: sampleRate || 48000,
            channelCount: channels === "STEREO" ? 2 : 1
          }
        })
      } catch (constraintErr: any) {
        // iOS Safari often rejects specific constraints — retry with basic audio
        console.warn("Strict audio constraints failed, falling back to basic:", constraintErr.name)
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      }
      
      if (typeof window.MediaRecorder === 'undefined') {
        throw new Error("Your browser/device does not support audio recording (MediaRecorder missing). Please update your iOS or use a different browser.")
      }

      // MIME type auto-detection for cross-browser/iOS compatibility
      const mimeTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/aac",
        "audio/ogg;codecs=opus",
      ]
      const supportedMime = mimeTypes.find(m => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m))
      const recorder = supportedMime 
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream)
      mediaRecorderRef.current = recorder
      setActiveStream(stream)

      // Recording timer
      const startTime = Date.now()
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = setInterval(() => {
        setRecordingTime(parseFloat(((Date.now() - startTime) / 1000).toFixed(1)))
      }, 100)
      // Safety net: stop automatically so a forgotten recording can never run for minutes
      autoStopRef.current = setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
          mediaRecorderRef.current.stop()
        }
      }, AUTO_STOP_SECONDS * 1000)

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data)
        }
      }

      recorder.onstop = async () => {
        setActiveStream(null)
        // Stop all track streams
        stream.getTracks().forEach(t => t.stop())

        setVolumeLevel(0)
        if (timerIntervalRef.current) { clearInterval(timerIntervalRef.current); timerIntervalRef.current = null }
        if (autoStopRef.current) { clearTimeout(autoStopRef.current); autoStopRef.current = null }
        isStartingRef.current = false
        setSilentWarning(false)

        const rawBlob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/mp4" })
        // Real elapsed time from the clock (the old code read a stale state value captured when recording started)
        const finalSeconds = parseFloat(((Date.now() - startTime) / 1000).toFixed(1))
        setRecordingTime(finalSeconds)
        const durationMs = finalSeconds * 1000;
        
        // Fix WebM duration for Android/Chrome to prevent Cloudinary upload rejection
        if (rawBlob.type.includes("webm") && durationMs > 0) {
          fixWebmDuration(rawBlob, durationMs, (fixedBlob: Blob) => {
            const url = URL.createObjectURL(fixedBlob)
            setLocalAudioBlob(fixedBlob)
            setLocalAudioUrl(url)
            setRecordingId(null) // State transitions directly from Recording -> Review
          });
        } else {
          const url = URL.createObjectURL(rawBlob)
          setLocalAudioBlob(rawBlob)
          setLocalAudioUrl(url)
          setRecordingId(null) // State transitions directly from Recording -> Review
        }
      }

      recorder.start()
      isStartingRef.current = false
      setRecordingId(sentenceId)
    } catch (e: any) {
      isStartingRef.current = false
      alert("Microphone Error: " + (e.message || "Could not access microphone or feature is not supported on this device."))
      console.error("Recording error:", e)
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    // Do NOT setRecordingId(null) here! Let onstop handle the transition to prevent React DOM insertBefore crashes.
  }

  const handleUpload = async () => {
    if (!localAudioBlob) return

    setUploading(activeSentence.id)
    try {
      // Completely bypass Web Audio API on iOS/Chrome to prevent WKWebView crashes
      const durationSec = recordingTime;

      // Enforce Minimum/Maximum Duration
      if (minDuration !== null && durationSec < minDuration) {
        throw new Error(`Recording is too short (${durationSec.toFixed(1)}s). Minimum required is ${minDuration}s.`)
      }
      if (maxDuration !== null && durationSec > maxDuration) {
        throw new Error(`Recording is too long (${durationSec.toFixed(1)}s). Maximum allowed is ${maxDuration}s.`)
      }

      // Convert WEBM/MP4 to WAV matching project specs
      let finalBlob = localAudioBlob;
      let fileExt = "wav"; // Default to wav if conversion succeeds
      
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const arrayBuffer = await localAudioBlob.arrayBuffer();
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        
        // Target settings from project
        const targetSampleRate = sampleRate || audioBuffer.sampleRate;
        const targetChannels = parseInt(channels) || 1;
        
        // Resample using OfflineAudioContext (length must be an integer!)
        const lengthInFrames = Math.max(1, Math.ceil(audioBuffer.duration * targetSampleRate));
        const offlineCtx = new OfflineAudioContext(
          targetChannels,
          lengthInFrames,
          targetSampleRate
        );
        const source = offlineCtx.createBufferSource();
        source.buffer = audioBuffer;
        
        if (enableNoiseCancellation) {
          // Smart AC/Hum removal: High-pass filter at 85Hz completely kills low-frequency rumble
          // without affecting human speech intelligibility.
          const highpass = offlineCtx.createBiquadFilter();
          highpass.type = "highpass";
          highpass.frequency.value = 85; 
          
          source.connect(highpass);
          highpass.connect(offlineCtx.destination);
        } else {
          source.connect(offlineCtx.destination);
        }
        
        source.start(0);
        
        const resampledBuffer = await offlineCtx.startRendering();
        audioCtx.close();
        
        // Encode to WAV
        const numOfChan = resampledBuffer.numberOfChannels;
        const length = resampledBuffer.length * numOfChan * 2 + 44;
        const out = new ArrayBuffer(length);
        const view = new DataView(out);
        let pos = 0;
        
        const setUint16 = (data: number) => { view.setUint16(pos, data, true); pos += 2; };
        const setUint32 = (data: number) => { view.setUint32(pos, data, true); pos += 4; };
        
        setUint32(0x46464952); // "RIFF"
        setUint32(length - 8); // file length - 8
        setUint32(0x45564157); // "WAVE"
        setUint32(0x20746d66); // "fmt " chunk
        setUint32(16); // length = 16
        setUint16(1); // PCM (uncompressed)
        setUint16(numOfChan);
        setUint32(targetSampleRate);
        setUint32(targetSampleRate * 2 * numOfChan); // avg. bytes/sec
        setUint16(numOfChan * 2); // block-align
        setUint16(16); // 16-bit
        setUint32(0x61746164); // "data" - chunk
        setUint32(length - pos - 4); // chunk length
        
        const channelData = [];
        for(let i = 0; i < numOfChan; i++) channelData.push(resampledBuffer.getChannelData(i));
        
        let offset = 0;
        while(pos < length) {
          for(let i = 0; i < numOfChan; i++) {
            let sample = Math.max(-1, Math.min(1, channelData[i][offset]));
            sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
            view.setInt16(pos, sample, true);
            pos += 2;
          }
          offset++;
        }
        
        finalBlob = new Blob([view], { type: "audio/wav" });
      } catch (err) {
        console.error("WAV conversion failed, falling back to raw recording:", err);
        finalBlob = localAudioBlob;
        fileExt = finalBlob.type.includes("mp4") || finalBlob.type.includes("m4a") ? "mp4" : "webm";
      }

      // 1) Ask the server to sign one upload (no audio leaves the browser for this step).
      const signRes = await fetch("/api/recordings/sign-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentenceId: activeSentence.id, mimeType: finalBlob.type, ext: fileExt }),
      })
      const sign = await signRes.json().catch(() => ({} as any))
      if (!signRes.ok || !sign.cloudName) {
        throw new Error(sign.error || "Upload could not be started")
      }

      // 2) Send the WAV straight to Cloudinary.
      const uploadBody = new FormData()
      uploadBody.append("file", finalBlob, sign.filename || `recording.${fileExt}`)
      uploadBody.append("api_key", sign.apiKey)
      uploadBody.append("timestamp", String(sign.timestamp))
      uploadBody.append("public_id", sign.publicId)
      uploadBody.append("signature", sign.signature)
      const cloudRes = await fetch(`https://api.cloudinary.com/v1_1/${sign.cloudName}/auto/upload`, {
        method: "POST",
        body: uploadBody,
      })
      const cloudJson = await cloudRes.json().catch(() => ({} as any))
      if (!cloudRes.ok || !cloudJson.secure_url) {
        throw new Error(cloudJson?.error?.message || "Cloudinary upload failed")
      }

      // 3) Save the metadata.
      const res = await finalizeVoiceRecording({
        sentenceId: activeSentence.id,
        publicId: cloudJson.public_id,
        secureUrl: cloudJson.secure_url,
        fileSize: finalBlob.size,
        duration: durationSec,
        audioFormat: fileExt.toUpperCase(),
        sampleRate,
        bitDepth,
        channels,
      })
      if (res.success && res.url) {
        setRecordedMap(prev => ({
          ...prev,
          [activeSentence.id]: { url: res.url!, status: "PENDING", reason: null }
        }))
        // Discard local review states
        setLocalAudioBlob(null)
        setLocalAudioUrl(null)

        // Auto-advance if there are remaining sentences
        if (currentIndex < sentences.length - 1) {
          setTimeout(() => {
            setCurrentIndex(prev => prev + 1)
          }, 600)
        }
      } else if (isStaleServerActionError(res.error)) {
        alert("تم تحديث المنصة، فالرفع لم يكتمل.\nهيتم تحديث الصفحة الآن، وبعدها أعد تسجيل الجملة الحالية.\n\nThe platform was updated, so this upload failed. The page will reload; please record this sentence again.")
        window.location.reload()
      } else {
        alert(res.error || "Upload failed")
      }
    } catch (err: any) {
      if (isStaleServerActionError(err?.message)) {
        alert("تم تحديث المنصة أثناء التسجيل، فالرفع لم يكتمل.\nهيتم تحديث الصفحة الآن، وبعدها أعد تسجيل الجملة الحالية.\n\nThe platform was updated, so this upload failed. The page will reload; please record this sentence again.")
        window.location.reload()
        return
      }
      alert(`Audio Validation Error: ${err.message}`)
    } finally {
      setUploading(null)
    }
  }

  const playRecording = (url: string) => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    if (playingUrl === url) {
      setPlayingUrl(null)
      return
    }
    const audio = new Audio(url)
    audio.onended = () => setPlayingUrl(null)
    audio.play()
    audioRef.current = audio
    setPlayingUrl(url)
  }

  const downloadZip = async () => {
    setDownloading(true)
    try {
      const res = await fetch(`/api/recordings/download?projectId=${projectId}`)
      if (!res.ok) throw new Error("Download failed")
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `recordings_${projectId}.zip`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert("Failed to download ZIP")
    }
    setDownloading(false)
  }

  // Only lock if the whole application is UNDER_REVIEW or APPROVED, or the specific recording is ACCEPTED
  const isLocked = applicationStatus === "UNDER_REVIEW" || applicationStatus === "APPROVED" || (savedRecord && savedRecord.status === "ACCEPTED")

  if (!isNoiseTestPassed) {
    return (
      <div className="space-y-6" translate="no">
        <div className="glass p-8 sm:p-12 rounded-3xl border border-border text-center max-w-2xl mx-auto">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldAlert className="w-10 h-10 text-primary" />
          </div>
          <h2 className="text-2xl font-black mb-4">Environment Noise Test Required</h2>
          <p className="text-foreground/70 mb-8 max-w-md mx-auto">
            This project requires a mandatory background noise test before you can begin recording. This ensures your audio will not be rejected due to environmental noise.
          </p>
          
          {noiseTestWarning && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl mb-8 animate-in fade-in">
              <p className="text-red-500 font-bold">{noiseTestWarning}</p>
            </div>
          )}

          <button
            onClick={runNoiseTest}
            disabled={isNoiseTesting}
            className="w-full sm:w-auto px-8 py-4 bg-primary text-primary-foreground font-bold rounded-2xl shadow-lg shadow-primary/25 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/30 transition-all disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {isNoiseTesting ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                Listening for 3 seconds... Please be quiet.
              </span>
            ) : (
              "Run Environment Noise Test"
            )}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6" translate="no">
      {/* Constraints Indicator */}
      <div className="p-4 bg-primary/5 rounded-2xl border border-primary/20 flex flex-wrap gap-3 text-xs font-semibold">
        <span className="px-2.5 py-1 bg-primary/10 rounded-lg text-primary">Format: {audioFormat}</span>
        <span className="px-2.5 py-1 bg-primary/10 rounded-lg text-primary">Sample Rate: {sampleRate} Hz</span>
        <span className="px-2.5 py-1 bg-primary/10 rounded-lg text-primary">Bit Depth: {bitDepth}-bit</span>
        <span className="px-2.5 py-1 bg-primary/10 rounded-lg text-primary">Channels: {channels}</span>
        {minDuration && <span className="px-2.5 py-1 bg-primary/10 rounded-lg text-primary font-bold">Min: {minDuration}s</span>}
        {maxDuration && <span className="px-2.5 py-1 bg-primary/10 rounded-lg text-primary font-bold">Max: {maxDuration}s</span>}
      </div>

      {/* Header Info Panel */}
      <div className="glass p-6 rounded-2xl border border-border">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Mic className="w-5 h-5 text-primary" /> Voice Recording Session
            </h2>
            <p className="text-sm text-foreground/60 mt-1">
              Read the sentences one by one. The system validates specifications in real-time.
            </p>
            {speakerCode && (
              <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/25 rounded-lg">
                <span className="text-xs text-foreground/50 font-semibold">كودك:</span>
                <span className="text-base font-black text-primary tracking-widest">{speakerCode}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-2xl font-black text-primary">{totalRecorded}<span className="text-foreground/40 text-lg">/{totalSentences}</span></p>
              <p className="text-xs text-foreground/50">Completed</p>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="w-full bg-border rounded-full h-2">
            <div
              className="bg-primary rounded-full h-2 transition-all duration-500"
              style={{ width: `${totalSentences > 0 ? (totalRecorded / totalSentences) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Active Sentence Visual Wizard Card */}
      <div className="glass p-6 sm:p-10 rounded-3xl border border-border relative overflow-hidden bg-card/40">
        <div className="absolute top-4 right-6 text-sm font-bold text-foreground/40 flex items-center gap-3">
          {activeSentence.audioId ? (
            <span className="px-3 py-1.5 bg-primary/15 text-primary border border-primary/30 rounded-lg font-black text-base tracking-wide">
              {activeSentence.audioId}
            </span>
          ) : (
            <span className="px-2.5 py-1 bg-foreground/10 text-foreground/60 border border-border rounded-lg">
              #{currentIndex + 1}
            </span>
          )}
          <span className="text-xs text-foreground/40">{currentIndex + 1} / {totalSentences}</span>
        </div>

        <div className="space-y-8 mt-4 text-center">
          {/* Large Sentence Text */}
          <div className="py-4">
            <p className="text-xs text-foreground/40 font-bold uppercase tracking-widest mb-2">Please read the following text:</p>
            <h2 className="text-2xl sm:text-4xl font-black text-foreground leading-relaxed whitespace-pre-line px-4" dir="auto">
              "{activeSentence.text}"
            </h2>
            
            {(activeSentence.note || (activeSentence.speed && activeSentence.speed.length > 15 && !['بطيء', 'عادي', 'سريع', 'slow', 'normal', 'fast'].includes(activeSentence.speed.trim().toLowerCase()))) && (
                  <div className="mt-4 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl max-w-2xl mx-auto text-yellow-700 dark:text-yellow-500 text-sm font-semibold">
                    <strong className="block mb-1">ملاحظة:</strong>
                    <p dir="auto" className="whitespace-pre-line">{activeSentence.note || activeSentence.speed}</p>
                  </div>
                )}
                
                {/* Speed Instructions (Compact Pill) */}
              {activeSentence.speed && activeSentence.speed.length <= 15 && (
                <div className="mt-4 flex justify-center">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-50 text-red-600 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-full text-sm font-semibold shadow-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <span>
                    {(activeSentence.speed.trim() === 'بطيء' || activeSentence.speed.trim() === '慢' || activeSentence.speed.trim().toLowerCase() === 'slow') && "تعليمات السرعة: بطيء (تحدث ببطء ووضوح)"}
                    {(activeSentence.speed.trim() === 'عادي' || activeSentence.speed.trim() === '正常' || activeSentence.speed.trim().toLowerCase() === 'normal') && "تعليمات السرعة: عادي"}
                    {(activeSentence.speed.trim() === 'سريع' || activeSentence.speed.trim() === '快' || activeSentence.speed.trim().toLowerCase() === 'fast') && "تعليمات السرعة: سريع (تحدث بشكل أسرع)"}
                    {!['بطيء', 'عادي', 'سريع', '慢', '正常', '快', 'slow', 'normal', 'fast'].includes(activeSentence.speed.trim().toLowerCase()) && `تعليمات السرعة: ${activeSentence.speed}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Locked / Uploaded Status Alert */}
          {isLocked && (
            <div className="px-4 py-2 bg-green-50 text-green-700 dark:bg-green-500/10 border border-green-200 dark:border-green-500/25 rounded-xl max-w-md mx-auto flex items-center justify-center gap-2 text-sm shadow-sm">
              <Lock className="w-4 h-4" />
              <span className="font-bold">Locked:</span>
              <span className="text-xs">Pending Quality Control</span>
            </div>
          )}

          {/* QC Rejection Banner */}
          {savedRecord && savedRecord.status === "REJECTED" && (
            <div className="px-4 py-2 bg-red-50 text-red-700 dark:bg-red-500/10 border border-red-200 dark:border-red-500/25 rounded-xl max-w-md mx-auto flex flex-col sm:flex-row items-center justify-center gap-2 text-sm shadow-sm">
              <div className="flex items-center gap-1.5 font-bold"><ShieldAlert className="w-4 h-4" /> Rejected</div>
              {savedRecord.reason && <span className="text-xs sm:border-l sm:border-red-300 sm:pl-2">Reason: {savedRecord.reason}</span>}
            </div>
          )}

          {/* QC Re-recording Banner */}
          {savedRecord && savedRecord.status === "NEED_RE_RECORD" && (
            <div className="px-4 py-2 bg-yellow-50 text-yellow-700 dark:bg-yellow-500/10 border border-yellow-200 dark:border-yellow-500/25 rounded-xl max-w-md mx-auto flex flex-col sm:flex-row items-center justify-center gap-2 text-sm shadow-sm">
              <div className="flex items-center gap-1.5 font-bold"><RotateCcw className="w-4 h-4" /> QC Re-recording Requested</div>
              {savedRecord.reason && <span className="text-xs font-semibold sm:border-l sm:border-yellow-300 sm:pl-2">{savedRecord.reason}</span>}
            </div>
          )}

          {/* Interactive Recording Area */}
          <div className="max-w-md mx-auto p-6 bg-background/50 border border-border/80 rounded-2xl">
            {recordingId ? (
              // ───────── Active Recording Mode ─────────
              <div key="mode-recording" className="space-y-4">
                <div className="flex items-center justify-center gap-2 text-red-500 font-bold animate-pulse">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                  Recording... ({recordingTime.toFixed(1)}s)
                </div>

                {silentWarning && (
                  <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-xs font-semibold text-yellow-700 dark:text-yellow-500 text-center">
                    لا أسمع صوتاً من الميكروفون. تأكد أنه يعمل وتحدث بوضوح، أو اضغط إيقاف وأعد المحاولة.
                    <span className="block" dir="ltr">No sound from the microphone. Check it and speak clearly, or stop and try again.</span>
                  </div>
                )}

                {/* Audio Waveform Visualizer */}
                <AudioWaveformVisualizer
                  isRecording={true}
                  stream={activeStream}
                  recordingTime={recordingTime}
                  barCount={36}
                  onVolumeChange={setVolumeLevel}
                />

                <button
                  onClick={stopRecording}
                  className="w-full py-3 bg-red-500 text-white font-bold rounded-xl hover:bg-red-600 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-red-500/20"
                >
                  <Square className="w-4 h-4" /> Stop Recording
                </button>
              </div>
            ) : localAudioUrl ? (
              // ───────── Local Review & Submit Mode ─────────
              <div key="mode-review" className="space-y-4">
                <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-xs font-semibold text-yellow-600">
                  Listen to the recording before uploading.
                </div>

                {/* Audio Waveform Visualizer for Review Playback */}
                <AudioWaveformVisualizer
                  isPlaying={playingUrl === localAudioUrl}
                  barCount={36}
                />

                <div className="flex gap-2">
                  {/* Local Listen */}
                  <button
                    onClick={() => playRecording(localAudioUrl)}
                    className="flex-1 py-3 border border-border hover:border-primary/30 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2"
                  >
                    {playingUrl === localAudioUrl ? (
                      <><Square className="w-4 h-4 text-primary" /> Stop Playback</>
                    ) : (
                      <><Play className="w-4 h-4 text-primary" /> Play Recording</>
                    )}
                  </button>

                  {/* Redo */}
                  <button
                    onClick={() => {
                      setLocalAudioBlob(null)
                      setLocalAudioUrl(null)
                    }}
                    className="px-4 border border-border hover:bg-red-500/10 hover:border-red-500/30 rounded-xl text-red-500 transition-colors flex items-center justify-center"
                    title="Record Again"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                {/* Upload Action */}
                <button
                  onClick={handleUpload}
                  disabled={!!uploading}
                  className="w-full py-3 bg-primary text-primary-foreground font-bold rounded-xl hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-primary/20 disabled:opacity-50"
                >
                  {uploading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Uploading...</>
                  ) : (
                    <><UploadCloud className="w-4.5 h-4.5" /> Save & Submit</>
                  )}
                </button>
              </div>
            ) : savedRecord ? (
              // ───────── Already Saved & Uploaded Mode ─────────
              <div key="mode-saved" className="space-y-4">
                <div className={`flex flex-col items-center justify-center gap-2 text-sm font-bold p-4 rounded-xl border ${
                  savedRecord.status === 'ACCEPTED' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                  savedRecord.status === 'NEED_RE_RECORD' ? 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' :
                  savedRecord.status === 'REJECTED' ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                  'bg-primary/10 text-primary border-primary/20'
                }`}>
                  <div className="flex items-center gap-2">
                    {savedRecord.status === 'ACCEPTED' ? <Check className="w-5 h-5" /> : 
                     savedRecord.status === 'NEED_RE_RECORD' ? <RotateCcw className="w-5 h-5" /> : 
                     savedRecord.status === 'REJECTED' ? <X className="w-5 h-5" /> :
                     <Check className="w-5 h-5" />}
                    {savedRecord.status === 'ACCEPTED' ? 'Sentence Accepted' :
                     savedRecord.status === 'NEED_RE_RECORD' ? 'Re-record Required' :
                     savedRecord.status === 'REJECTED' ? 'Recording Rejected' :
                     'Saved & Uploaded'}
                  </div>
                  
                  {savedRecord.status === 'NEED_RE_RECORD' && savedRecord.reason && (
                    <p className="mt-2 text-xs opacity-90 text-center font-normal text-yellow-600">
                      <strong className="block mb-1 text-sm">Feedback:</strong>
                      {savedRecord.reason}
                    </p>
                  )}
                  {savedRecord.status === 'REJECTED' && savedRecord.reason && (
                    <p className="mt-2 text-xs opacity-90 text-center font-normal text-red-500">
                      <strong className="block mb-1 text-sm">Reason:</strong>
                      {savedRecord.reason}
                    </p>
                  )}
                </div>

                {savedRecord.status !== 'NEED_RE_RECORD' && (
                  <>
                    <AudioWaveformVisualizer
                      isPlaying={playingUrl === savedRecord.url}
                      barCount={36}
                    />
                    <button
                      onClick={() => playRecording(savedRecord.url)}
                      className="w-full py-3 bg-card border border-border hover:border-primary/30 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2"
                    >
                      {playingUrl === savedRecord.url ? (
                        <><Square className="w-4 h-4 text-primary" /> Stop Playback</>
                      ) : (
                        <><Play className="w-4 h-4 text-primary" /> Play Uploaded Audio</>
                      )}
                    </button>
                  </>
                )}

                {!isLocked && (
                  <button
                    onClick={() => startRecording(activeSentence.id)}
                    className="w-full py-3 border border-dashed border-red-500/40 text-red-500 font-bold rounded-xl hover:bg-red-500/5 transition-colors flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" /> Re-record
                  </button>
                )}
              </div>
            ) : (
              // ───────── Idle / Ready Mode ─────────
              <div key="mode-idle" className="space-y-4">
                <p className="text-xs text-foreground/50">Ready to record. Click button below.</p>
                <button
                  onClick={() => startRecording(activeSentence.id)}
                  className="w-full py-3.5 bg-primary text-primary-foreground font-black rounded-xl hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 hover:-translate-y-0.5 flex items-center justify-center gap-2"
                >
                  <Mic className="w-4.5 h-4.5" /> Click to Record
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Wizard Navigation Footer */}
        <div className="flex items-center justify-between border-t border-border mt-10 pt-6">
          <button
            onClick={() => {
              // Discard unsaved local reviews
              setLocalAudioBlob(null)
              setLocalAudioUrl(null)
              setCurrentIndex(prev => Math.max(0, prev - 1))
            }}
            disabled={currentIndex === 0}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-card border border-border rounded-xl font-bold text-sm text-foreground/70 hover:bg-primary/10 hover:text-primary transition-colors disabled:opacity-40 disabled:hover:bg-card disabled:hover:text-foreground/70"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>

          <button
            onClick={() => {
              // Discard unsaved local reviews
              setLocalAudioBlob(null)
              setLocalAudioUrl(null)
              setCurrentIndex(prev => Math.min(sentences.length - 1, prev + 1))
            }}
            disabled={currentIndex === sentences.length - 1}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-card border border-border rounded-xl font-bold text-sm text-foreground/70 hover:bg-primary/10 hover:text-primary transition-colors disabled:opacity-40 disabled:hover:bg-card disabled:hover:text-foreground/70"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Grid selector representing all sentences for easy click-to-nav */}
      <div className="glass p-5 rounded-2xl border border-border">
        <h3 className="text-xs font-bold text-foreground/50 uppercase tracking-wider mb-3">All Sentences Map:</h3>
        <div className="flex flex-wrap gap-2">
          {sentences.map((s, idx) => {
            const status = recordedMap[s.id]?.status
            const hasRec = !!recordedMap[s.id]?.url
            const isActive = idx === currentIndex

            let bgClass = "bg-card border-border text-foreground/60 hover:border-primary/50"
            if (isActive) {
              bgClass = "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/25"
            } else if (status === "ACCEPTED") {
              bgClass = "bg-green-500/20 text-green-500 border-green-500/30"
            } else if (status === "REJECTED") {
              bgClass = "bg-red-500/20 text-red-500 border-red-500/30 animate-pulse"
            } else if (status === "NEED_RE_RECORD") {
              bgClass = "bg-yellow-500/20 text-yellow-600 border-yellow-500/30"
            } else if (hasRec) {
              bgClass = "bg-blue-500/20 text-blue-500 border-blue-500/30"
            }

            return (
              <button
                key={s.id}
                onClick={() => {
                  setLocalAudioBlob(null)
                  setLocalAudioUrl(null)
                  setCurrentIndex(idx)
                }}
                className={`min-w-[36px] h-9 px-1.5 rounded-xl flex items-center justify-center text-xs font-black border transition-all ${bgClass}`}
              >
                {s.audioId || (idx + 1)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Final success alert */}
      {allDone && (
        <div className="p-6 bg-green-500/10 border border-green-500/20 rounded-2xl text-center">
          <Check className="w-8 h-8 text-green-500 mx-auto mb-2" />
          <p className="font-bold text-green-500">All sentences recorded! 🎉</p>
          <p className="text-sm text-foreground/60 mt-1">Your recordings are now saved.</p>
          
          {!submittedAll && applicationStatus !== "UNDER_REVIEW" && applicationStatus !== "APPROVED" ? (
            <button
              onClick={async () => {
                setIsSubmittingAll(true)
                try {
                  const res = await submitAllRecordings(projectId)
                  if (res.success) {
                    setSubmittedAll(true)
                  } else if (isStaleServerActionError(res.error)) {
                    alert("تم تحديث المنصة. هيتم تحديث الصفحة الآن.\n\nThe platform was updated. The page will reload now.")
                    window.location.reload()
                  } else {
                    alert("Failed to notify admin: " + res.error)
                  }
                } catch (err: any) {
                  if (isStaleServerActionError(err?.message)) {
                    alert("تم تحديث المنصة. هيتم تحديث الصفحة الآن.\n\nThe platform was updated. The page will reload now.")
                    window.location.reload()
                  } else {
                    alert("Failed to submit: " + (err?.message || err))
                  }
                } finally {
                  setIsSubmittingAll(false)
                }
              }}
              disabled={isSubmittingAll}
              className="mt-6 px-6 py-3 bg-green-500 text-white font-bold rounded-xl hover:bg-green-600 transition-all flex items-center justify-center gap-2 mx-auto shadow-lg shadow-green-500/20 disabled:opacity-50"
            >
              {isSubmittingAll ? <Loader2 className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
              {isSubmittingAll ? "Submitting..." : "Submit to Admin for Review"}
            </button>
          ) : (
            <div className="mt-6 flex flex-col gap-4">
              <div className="p-4 bg-green-500/20 rounded-xl text-green-600 font-bold flex items-center justify-center gap-2">
                <Check className="w-5 h-5" /> Successfully submitted to Admin!
              </div>
              <p className="text-sm text-foreground/60">
                Your recordings have been submitted. The admin will review them shortly.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function audioBufferToWav(buffer: AudioBuffer, bitDepth: number = 16): ArrayBuffer {
  const numChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const format = 1 // 1 = PCM uncompressed
  const bytesPerSample = bitDepth === 24 ? 3 : 2
  const blockAlign = numChannels * bytesPerSample
  
  const bufferLength = buffer.length
  const dataLength = bufferLength * blockAlign
  const headerLength = 44
  
  const wav = new ArrayBuffer(headerLength + dataLength)
  const view = new DataView(wav)
  
  // RIFF identifier
  writeString(view, 0, "RIFF")
  // file length minus RIFF identifier length and file description length
  view.setUint32(4, 36 + dataLength, true)
  // RIFF type
  writeString(view, 8, "WAVE")
  // format chunk identifier
  writeString(view, 12, "fmt ")
  // format chunk length
  view.setUint32(16, 16, true)
  // sample format (raw)
  view.setUint16(20, format, true)
  // channel count
  view.setUint16(22, numChannels, true)
  // sample rate
  view.setUint32(24, sampleRate, true)
  // byte rate = (sample rate * block align)
  view.setUint32(28, sampleRate * blockAlign, true)
  // block align (channel count * bytes per sample)
  view.setUint16(32, blockAlign, true)
  // bits per sample
  view.setUint16(34, bitDepth, true)
  // data chunk identifier
  writeString(view, 36, "data")
  // data chunk length
  view.setUint32(40, dataLength, true)
  
  // Write interleaved PCM samples
  const offset = 44
  if (bitDepth === 24) {
    for (let i = 0; i < bufferLength; i++) {
      for (let channel = 0; channel < numChannels; channel++) {
        let sample = buffer.getChannelData(channel)[i]
        // clamp sample to [-1, 1]
        sample = Math.max(-1, Math.min(1, sample))
        // convert to 24-bit integer
        const sampleVal = sample < 0 ? sample * 0x800000 : sample * 0x7FFFFF
        const intVal = Math.floor(sampleVal)
        const index = offset + (i * blockAlign) + (channel * bytesPerSample)
        view.setUint8(index, intVal & 0xFF)
        view.setUint8(index + 1, (intVal >> 8) & 0xFF)
        view.setUint8(index + 2, (intVal >> 16) & 0xFF)
      }
    }
  } else {
    // 16-bit PCM
    for (let i = 0; i < bufferLength; i++) {
      for (let channel = 0; channel < numChannels; channel++) {
        let sample = buffer.getChannelData(channel)[i]
        // clamp sample to [-1, 1]
        sample = Math.max(-1, Math.min(1, sample))
        // convert to 16-bit integer
        const sampleVal = sample < 0 ? sample * 0x8000 : sample * 0x7FFF
        view.setInt16(offset + (i * blockAlign) + (channel * bytesPerSample), Math.floor(sampleVal), true)
      }
    }
  }
  
  return wav
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i))
  }
}
