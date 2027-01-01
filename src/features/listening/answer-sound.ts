// A soft, 75ms wooden tap. Inline PCM avoids network and decoding delays.
const PCM_WAV = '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'
let media: HTMLAudioElement | undefined
let context: AudioContext | undefined
let buffer: AudioBuffer | undefined
let preferMedia = false
let sessionChecked = false

function getMedia() {
  if (!media) {
    media = new Audio('data:audio/wav;base64,' + PCM_WAV)
    media.preload = 'auto'
    media.load()
  }
  return media
}

function prepare() {
  if (typeof window === 'undefined') return
  try {
    if (!sessionChecked) {
      sessionChecked = true
      const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      if (appleMobile) {
        // On Apple mobile devices preserve audible media playback. If the
        // playback audio-session API is unavailable, use HTML media instead.
        const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
        if (session) {
          try { session.type = 'playback' } catch { preferMedia = true }
        } else preferMedia = true
      }
    }
    if (preferMedia) return
    const Audio = window.AudioContext ?? (window as Window & {
      webkitAudioContext?: typeof AudioContext
    }).webkitAudioContext
    if (!Audio) return
    if (!context || context.state === 'closed') {
      context = new Audio({ latencyHint: 'interactive' })
      const pcm = atob(PCM_WAV)
      buffer = context.createBuffer(1, (pcm.length - 44) / 2, 24000)
      const samples = buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) {
        const index = 44 + i * 2
        const raw = pcm.charCodeAt(index) | (pcm.charCodeAt(index + 1) << 8)
        samples[i] = (raw >= 32768 ? raw - 65536 : raw) / 32768
      }
    }
    if (context.state !== 'running') void context.resume().catch(() => {})
  } catch { /* Media fallback remains available. */ }
}

if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
  // Prepare before the answer handler, on the user's earlier navigation tap.
  try { getMedia() } catch { /* Unsupported media. */ }
  const warm = (event: Event) => {
    if (event.target instanceof Element && event.target.closest('.listening-page')) prepare()
  }
  document.addEventListener('pointerup', warm, true)
  document.addEventListener('click', warm, true)
}

export function playAnswerTap(): void {
  if (typeof window === 'undefined') return
  prepare()
  if (!preferMedia && context?.state === 'running' && buffer) {
    try {
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      source.onended = () => source.disconnect()
      source.start()
      return
    } catch { /* Play the same sound via media instead. */ }
  }
  try {
    const a = getMedia()
    if (a.currentTime > 0) a.currentTime = 0
    a.muted = false
    void a.play().catch(() => {})
  } catch { /* Audio feedback never blocks answering. */ }
}
