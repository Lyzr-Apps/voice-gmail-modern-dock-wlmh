'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { HiMicrophone, HiStop, HiArrowDown, HiEnvelope, HiMagnifyingGlass, HiCheck, HiExclamationTriangle, HiArrowPath, HiSignal } from 'react-icons/hi2'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'

// ── Types ──────────────────────────────────────────────────────────────────────

type SessionStatus = 'idle' | 'connecting' | 'listening' | 'processing' | 'speaking' | 'error'

interface TranscriptEntry {
  id: string
  role: 'user' | 'agent' | 'action'
  text: string
  timestamp: Date
}

const AGENT_ID = '69a026e08ded04faf8347c20'

// ── Sample Data ────────────────────────────────────────────────────────────────

const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { id: '1', role: 'user', text: 'Read my latest emails', timestamp: new Date() },
  { id: '2', role: 'agent', text: 'You have 3 new emails. The first is from Sarah Chen regarding the Q4 Budget Review, received 15 minutes ago. The second is from Mike Torres about the Team Standup Notes, received 1 hour ago. The third is from Lisa Park with the subject Project Timeline Update, received 2 hours ago. Would you like me to read any of them in detail?', timestamp: new Date() },
  { id: '3', role: 'action', text: '[GMAIL_FETCH_EMAILS] Retrieved 3 unread messages', timestamp: new Date() },
  { id: '4', role: 'user', text: 'Reply to Sarah and say I will review the budget by Friday', timestamp: new Date() },
  { id: '5', role: 'agent', text: 'Done. I have sent a reply to Sarah Chen confirming you will review the Q4 budget by Friday.', timestamp: new Date() },
  { id: '6', role: 'action', text: '[GMAIL_SEND_EMAIL] Reply sent to sarah.chen@company.com', timestamp: new Date() },
]

// ── Waveform Component ─────────────────────────────────────────────────────────

function WaveformBars({ isActive, status }: { isActive: boolean; status: SessionStatus }) {
  const barCount = 12
  const bars = Array.from({ length: barCount }, (_, i) => i)
  const isAnimating = isActive && (status === 'listening' || status === 'speaking' || status === 'processing')

  return (
    <div className="flex items-center justify-center gap-[3px] h-16">
      {bars.map((i) => (
        <div
          key={i}
          className={`w-[4px] transition-all duration-150 ${isAnimating ? (status === 'speaking' ? 'bg-red-600' : 'bg-black') : 'bg-black'}`}
          style={{
            height: isAnimating ? undefined : '8px',
            animation: isAnimating ? `waveform 0.6s ease-in-out infinite` : 'none',
            animationDelay: isAnimating ? `${i * 0.05}s` : '0s',
          }}
        />
      ))}
    </div>
  )
}

// ── Status Label Component ─────────────────────────────────────────────────────

function StatusLabel({ status }: { status: SessionStatus }) {
  const config: Record<SessionStatus, { label: string; className: string }> = {
    idle: { label: 'IDLE', className: 'text-gray-400' },
    connecting: { label: 'CONNECTING...', className: 'text-black' },
    listening: { label: 'LISTENING...', className: 'text-red-600' },
    processing: { label: 'PROCESSING...', className: 'text-black' },
    speaking: { label: 'SPEAKING...', className: 'text-red-600' },
    error: { label: 'ERROR', className: 'text-red-600' },
  }
  const c = config[status] ?? config.idle
  return (
    <span className={`font-mono text-sm font-bold uppercase tracking-widest ${c.className}`}>
      {c.label}
    </span>
  )
}

// ── Transcript Item Component ──────────────────────────────────────────────────

function TranscriptItem({ entry }: { entry: TranscriptEntry }) {
  if (entry.role === 'action') {
    return (
      <div className="px-4 py-2 flex items-center gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wide px-2 py-1 border-[3px] border-black bg-white text-black inline-block">
          {entry.text}
        </span>
      </div>
    )
  }

  const isUser = entry.role === 'user'
  return (
    <div
      className={`px-4 py-3 font-mono text-sm leading-relaxed ${isUser ? 'bg-[hsl(0,0%,95%)]' : 'bg-white border-l-[3px] border-l-red-600'}`}
    >
      <div className="flex items-center gap-2 mb-1">
        <span className="font-black text-[11px] uppercase tracking-widest">
          {isUser ? 'YOU' : 'AGENT'}
        </span>
      </div>
      <p className="text-sm leading-[1.5]">{entry.text}</p>
    </div>
  )
}

// ── Error Boundary ─────────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white text-black font-mono">
          <div className="text-center p-8 max-w-md border-[3px] border-black">
            <h2 className="text-xl font-black mb-2 uppercase">Something went wrong</h2>
            <p className="text-sm mb-4">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-black text-white font-mono text-sm uppercase tracking-wide border-[3px] border-black"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── CSS for waveform animation (inline style tag approach avoided, using inline styles) ──

function WaveformStyles() {
  return null
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function Page() {
  const [status, setStatus] = useState<SessionStatus>('idle')
  const [isSessionActive, setIsSessionActive] = useState(false)
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [lastAction, setLastAction] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [isMuted, setIsMuted] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const nextPlayTimeRef = useRef<number>(0)
  const sampleRateRef = useRef<number>(24000)
  const transcriptEndRef = useRef<HTMLDivElement>(null)
  const isMutedRef = useRef(false)

  // Keep muted ref in sync
  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcript])

  // Determine which transcript to display
  const displayTranscript = showSampleData ? SAMPLE_TRANSCRIPT : transcript
  const displayLastAction = showSampleData ? '[GMAIL_SEND_EMAIL] Reply sent to sarah.chen@company.com' : lastAction
  const displayStatus = showSampleData ? 'listening' as SessionStatus : status
  const displayIsActive = showSampleData ? true : isSessionActive

  const addTranscript = useCallback((role: 'user' | 'agent' | 'action', text: string) => {
    setTranscript(prev => [...prev, {
      id: Date.now().toString() + Math.random().toString(36).slice(2),
      role,
      text,
      timestamp: new Date()
    }])
  }, [])

  // Play received audio chunks sequentially
  const playAudioChunk = useCallback((base64Audio: string) => {
    if (!audioContextRef.current) return
    const ctx = audioContextRef.current
    const raw = atob(base64Audio)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)

    const int16 = new Int16Array(bytes.buffer)
    const float32 = new Float32Array(int16.length)
    for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768

    const buffer = ctx.createBuffer(1, float32.length, sampleRateRef.current)
    buffer.copyToChannel(float32, 0)

    const source = ctx.createBufferSource()
    source.buffer = buffer

    const gainNode = ctx.createGain()
    gainNode.gain.value = 1.0
    gainNode.connect(ctx.destination)
    source.connect(gainNode)

    const now = ctx.currentTime
    const startTime = Math.max(now, nextPlayTimeRef.current)
    source.start(startTime)
    nextPlayTimeRef.current = startTime + buffer.duration
  }, [])

  const cleanup = useCallback(() => {
    processorRef.current?.disconnect()
    processorRef.current = null
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {})
    }
    audioContextRef.current = null
  }, [])

  const startSession = useCallback(async () => {
    setError(null)
    setStatus('connecting')
    setTranscript([])
    setLastAction('')

    try {
      // 1. Start voice session
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: AGENT_ID })
      })

      if (!res.ok) throw new Error(`Session start failed: ${res.status}`)
      const data = await res.json()
      const wsUrl = data?.wsUrl
      const audioConfig = data?.audioConfig
      sampleRateRef.current = audioConfig?.sampleRate || 24000

      if (!wsUrl) throw new Error('No WebSocket URL received from server')

      // 2. Set up AudioContext
      const ctx = new AudioContext({ sampleRate: sampleRateRef.current })
      audioContextRef.current = ctx
      nextPlayTimeRef.current = 0

      // 3. Get microphone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: sampleRateRef.current,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })
      streamRef.current = stream

      // 4. Connect WebSocket
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setStatus('listening')
        setIsSessionActive(true)

        const source = ctx.createMediaStreamSource(stream)
        const processor = ctx.createScriptProcessor(4096, 1, 1)
        processorRef.current = processor

        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return
          if (isMutedRef.current) return
          const input = e.inputBuffer.getChannelData(0)
          const int16 = new Int16Array(input.length)
          for (let i = 0; i < input.length; i++) {
            const s = Math.max(-1, Math.min(1, input[i]))
            int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
          }
          const base64 = btoa(String.fromCharCode(...new Uint8Array(int16.buffer)))
          ws.send(JSON.stringify({
            type: 'audio',
            audio: base64,
            sampleRate: sampleRateRef.current
          }))
        }

        // Connect processor to silent gain (NOT destination) to avoid echo
        const silentGain = ctx.createGain()
        silentGain.gain.value = 0
        silentGain.connect(ctx.destination)
        source.connect(processor)
        processor.connect(silentGain)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          switch (msg.type) {
            case 'audio':
              setStatus('speaking')
              if (msg.audio) playAudioChunk(msg.audio)
              break
            case 'transcript':
              if (msg.role === 'user') {
                setStatus('processing')
                if (msg.text) addTranscript('user', msg.text)
              } else if (msg.role === 'assistant') {
                if (msg.text) addTranscript('agent', msg.text)
                setStatus('listening')
              }
              break
            case 'thinking':
              setStatus('processing')
              break
            case 'clear':
              break
            case 'action':
              if (msg.action) {
                addTranscript('action', msg.action)
                setLastAction(msg.action)
              }
              break
            case 'error':
              setError(msg.message || 'Voice error occurred')
              setStatus('error')
              break
          }
        } catch {
          // Non-JSON message, ignore
        }
      }

      ws.onclose = () => {
        setIsSessionActive(false)
        setStatus('idle')
        cleanup()
      }

      ws.onerror = () => {
        setError('WebSocket connection failed. Check your network and try again.')
        setStatus('error')
        setIsSessionActive(false)
        cleanup()
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session')
      setStatus('error')
      setIsSessionActive(false)
    }
  }, [addTranscript, playAudioChunk, cleanup])

  const endSession = useCallback(() => {
    wsRef.current?.close()
    wsRef.current = null
    cleanup()
    setIsSessionActive(false)
    setStatus('idle')
    nextPlayTimeRef.current = 0
  }, [cleanup])

  const sendQuickAction = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'text',
        text
      }))
      addTranscript('user', text)
      setStatus('processing')
    }
  }, [addTranscript])

  const handleRetry = useCallback(() => {
    setError(null)
    setStatus('idle')
  }, [])

  // Waveform animation styles injected via useEffect
  const [stylesInjected, setStylesInjected] = useState(false)
  useEffect(() => {
    if (stylesInjected) return
    const styleEl = document.createElement('style')
    styleEl.textContent = `
      @keyframes waveform {
        0%, 100% { height: 8px; }
        50% { height: 32px; }
      }
    `
    document.head.appendChild(styleEl)
    setStylesInjected(true)
    return () => {
      document.head.removeChild(styleEl)
    }
  }, [stylesInjected])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-white text-black font-mono flex flex-col">

        {/* ── HEADER ────────────────────────────────────────────── */}
        <header className="border-b-[3px] border-black px-4 py-3 flex items-center justify-between">
          <h1 className="text-lg md:text-xl font-black uppercase tracking-widest leading-tight">
            VOICEMAIL AGENT
          </h1>
          <div className="flex items-center gap-4">
            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="font-mono text-[11px] uppercase tracking-wide cursor-pointer">
                Sample Data
              </Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
            {/* Gmail Connected Badge */}
            <div className="flex items-center gap-1.5 px-2 py-1 border-[3px] border-black">
              <HiSignal className="w-3.5 h-3.5" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wide">
                Connected
              </span>
            </div>
          </div>
        </header>

        {/* ── MAIN CONTENT ──────────────────────────────────────── */}
        <main className="flex-1 flex flex-col items-center justify-start p-4 md:p-8 gap-6 max-w-3xl mx-auto w-full">

          {/* ── VOICE SESSION PANEL ─────────────────────────────── */}
          <div className={`w-full border-[3px] p-6 md:p-8 flex flex-col items-center gap-6 ${displayIsActive && displayStatus === 'listening' ? 'border-red-600' : displayIsActive && displayStatus === 'speaking' ? 'border-red-600' : 'border-black'}`}>

            {/* Waveform */}
            <WaveformBars isActive={displayIsActive} status={displayStatus} />

            {/* Status */}
            <StatusLabel status={displayStatus} />

            {/* Start/End Button */}
            {!isSessionActive && !showSampleData ? (
              <button
                onClick={startSession}
                disabled={status === 'connecting'}
                className="flex items-center gap-3 px-8 py-4 border-[3px] border-black bg-white text-black font-mono text-sm font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <HiMicrophone className="w-5 h-5" />
                {status === 'connecting' ? 'CONNECTING...' : 'START VOICE SESSION'}
              </button>
            ) : !showSampleData ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={endSession}
                  className="flex items-center gap-3 px-8 py-4 border-[3px] border-black bg-black text-white font-mono text-sm font-bold uppercase tracking-widest hover:bg-red-600 hover:border-red-600 transition-colors"
                >
                  <HiStop className="w-5 h-5" />
                  END SESSION
                </button>
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className={`px-4 py-4 border-[3px] border-black font-mono text-[11px] font-bold uppercase tracking-widest transition-colors ${isMuted ? 'bg-red-600 text-white border-red-600' : 'bg-white text-black hover:bg-black hover:text-white'}`}
                >
                  {isMuted ? 'UNMUTE' : 'MUTE'}
                </button>
              </div>
            ) : (
              <button
                disabled
                className="flex items-center gap-3 px-8 py-4 border-[3px] border-black bg-black text-white font-mono text-sm font-bold uppercase tracking-widest opacity-70 cursor-not-allowed"
              >
                <HiStop className="w-5 h-5" />
                END SESSION
              </button>
            )}

            {/* Last Action Confirmation */}
            {displayLastAction ? (
              <div className="w-full border-[3px] border-black px-4 py-3 flex items-center gap-2">
                <HiCheck className="w-4 h-4 flex-shrink-0" />
                <span className="font-mono text-xs font-bold uppercase tracking-wide">
                  {displayLastAction}
                </span>
              </div>
            ) : null}
          </div>

          {/* ── ERROR STATE ─────────────────────────────────────── */}
          {error ? (
            <div className="w-full border-[3px] border-red-600 px-4 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HiExclamationTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
                <span className="font-mono text-sm font-bold uppercase">
                  {error}
                </span>
              </div>
              <button
                onClick={handleRetry}
                className="flex items-center gap-1.5 px-3 py-2 border-[3px] border-red-600 text-red-600 font-mono text-xs font-bold uppercase tracking-wide hover:bg-red-600 hover:text-white transition-colors flex-shrink-0"
              >
                <HiArrowPath className="w-3.5 h-3.5" />
                RETRY
              </button>
            </div>
          ) : null}

          {/* ── TRANSCRIPT PANEL ────────────────────────────────── */}
          <div className="w-full border-[3px] border-black flex flex-col">
            <div className="px-4 py-2 border-b-[3px] border-black">
              <span className="font-mono text-[11px] font-black uppercase tracking-widest">
                TRANSCRIPT
              </span>
            </div>

            {displayTranscript.length > 0 ? (
              <ScrollArea className="h-[320px]">
                <div className="divide-y divide-black">
                  {displayTranscript.map((entry) => (
                    <TranscriptItem key={entry.id} entry={entry} />
                  ))}
                  <div ref={transcriptEndRef} />
                </div>
              </ScrollArea>
            ) : (
              <div className="h-[200px] flex flex-col items-center justify-center gap-3 text-gray-400">
                <HiArrowDown className="w-6 h-6" />
                <span className="font-mono text-xs uppercase tracking-widest text-center">
                  No active session. Hit start.
                </span>
              </div>
            )}
          </div>

          {/* ── QUICK ACTIONS BAR ───────────────────────────────── */}
          <div className="w-full flex flex-wrap gap-3">
            <button
              onClick={() => isSessionActive ? sendQuickAction('Read my latest emails') : undefined}
              disabled={!isSessionActive && !showSampleData}
              className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-4 py-3 border-[3px] border-black font-mono text-xs font-bold uppercase tracking-wide bg-white text-black hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-black"
            >
              <HiEnvelope className="w-4 h-4" />
              READ LATEST
            </button>
            <button
              onClick={() => isSessionActive ? sendQuickAction('Compose a new email') : undefined}
              disabled={!isSessionActive && !showSampleData}
              className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-4 py-3 border-[3px] border-black font-mono text-xs font-bold uppercase tracking-wide bg-white text-black hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-black"
            >
              <HiMicrophone className="w-4 h-4" />
              SEND NEW
            </button>
            <button
              onClick={() => isSessionActive ? sendQuickAction('Search my contacts') : undefined}
              disabled={!isSessionActive && !showSampleData}
              className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-4 py-3 border-[3px] border-black font-mono text-xs font-bold uppercase tracking-wide bg-white text-black hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-black"
            >
              <HiMagnifyingGlass className="w-4 h-4" />
              SEARCH CONTACTS
            </button>
          </div>

          {/* ── AGENT INFO ──────────────────────────────────────── */}
          <div className="w-full border-[3px] border-black px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 ${isSessionActive ? 'bg-red-600' : 'bg-gray-300'}`} />
                <div>
                  <span className="font-mono text-[11px] font-black uppercase tracking-widest">
                    VoiceMail Agent
                  </span>
                  <span className="font-mono text-[11px] text-gray-400 ml-2">
                    // Voice-enabled Gmail assistant
                  </span>
                </div>
              </div>
              <span className="font-mono text-[10px] text-gray-400 uppercase tracking-wide hidden md:block">
                ID: {AGENT_ID}
              </span>
            </div>
          </div>

        </main>
      </div>
    </ErrorBoundary>
  )
}
