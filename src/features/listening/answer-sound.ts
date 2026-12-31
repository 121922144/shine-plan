// Use the same HTML media playback path as the existing English recordings.
const TAP_URL = '/assets/listening/audio/answer-tap.wav?v=2'
let audio: HTMLAudioElement | undefined

function getTapAudio(): HTMLAudioElement | undefined {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return
  if (!audio) {
    audio = new Audio(TAP_URL)
    audio.preload = 'auto'
    audio.volume = 0.85
  }
  return audio
}

// Warm the short clip as soon as the client loads the English module.
getTapAudio()

export function playAnswerTap(): void {
  try {
    const a = getTapAudio()
    if (!a) return
    a.muted = false
    // Restart the clip on each answer. Call play synchronously in the
    // accepted click/pointer-up handler, preserving Safari user activation.
    try { a.currentTime = 0 } catch { /* metadata may still be loading */ }
    void a.play().catch(() => { /* No sound must ever block answering. */ })
  } catch { /* Unsupported media. */ }
}
