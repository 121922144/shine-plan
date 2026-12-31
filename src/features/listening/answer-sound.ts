// A short, quiet sound for accepted answer interactions, independent of speech.
let context: AudioContext | undefined
export function playAnswerTap(): void {
  if (typeof window === 'undefined') return
  try {
    const Audio = window.AudioContext ?? (window as Window & {
      webkitAudioContext?: typeof AudioContext
    }).webkitAudioContext
    if (!Audio) return
    if (!context || context.state === 'closed') context = new Audio()
    const ctx = context
    const play = () => {
      if (ctx.state !== 'running') return
      try {
        const now = ctx.currentTime
        const tone = ctx.createOscillator()
        const gain = ctx.createGain()
        tone.type = 'sine'
        tone.frequency.setValueAtTime(740, now)
        tone.frequency.exponentialRampToValueAtTime(410, now + .045)
        gain.gain.setValueAtTime(.001, now)
        gain.gain.exponentialRampToValueAtTime(.12, now + .006)
        gain.gain.exponentialRampToValueAtTime(.001, now + .065)
        tone.connect(gain)
        gain.connect(ctx.destination)
        tone.onended = () => { tone.disconnect(); gain.disconnect() }
        tone.start(now)
        tone.stop(now + .075)
      } catch { /* Never prevent answering if audio fails. */ }
    }
    if (ctx.state === 'running') play()
    else void ctx.resume().then(play).catch(() => {})
  } catch { /* Audio unavailable. */ }
}
