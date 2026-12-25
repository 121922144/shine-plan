import { useCallback, useEffect, useRef, useState } from 'react'
type PlayerStatus = 'idle' | 'playing' | 'paused'
export function useSpeechPlayer() {
  const [status,setStatus] = useState<PlayerStatus>('idle')
  const [active,setActive] = useState('')
  const [rate,setRate] = useState(0.95)
  const [voices,setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voice,setVoice] = useState('')
  const [error,setError] = useState('')
  const sequence = useRef(0)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const stop = useCallback(() => {
    sequence.current++
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    utterance.current = null
    setStatus('idle'); setActive('')
  }, [])
  useEffect(() => {
    if (!('speechSynthesis' in window)) { setError('当前设备不支持英语朗读'); return }
    const synth = window.speechSynthesis
    const refresh = () => setVoices(synth.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang)))
    refresh(); synth.addEventListener('voiceschanged',refresh)
    const onHidden = () => { if (document.visibilityState === 'hidden') stop() }
    document.addEventListener('visibilitychange',onHidden)
    return () => { sequence.current++; synth.cancel(); utterance.current = null; synth.removeEventListener('voiceschanged',refresh); document.removeEventListener('visibilitychange',onHidden) }
  },[stop])
  const play = (id: string, content: string) => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { setError('当前设备不支持英语朗读'); return }
    const synth = window.speechSynthesis
    if (active === id && status === 'playing' && synth.speaking) { synth.pause(); setStatus('paused'); return }
    if (active === id && status === 'paused' && synth.paused) { synth.resume(); setStatus('playing'); return }
    const token = ++sequence.current
    synth.cancel(); setError('')
    const next = new SpeechSynthesisUtterance(content)
    next.lang = 'en-US'; next.rate = rate
    const available = synth.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang))
    const chosen = available.find(v => v.voiceURI === voice) || available.find(v => v.lang === 'en-US' && v.localService) || available.find(v => v.lang === 'en-US') || available[0]
    if (chosen) { next.voice = chosen; next.lang = chosen.lang }
    next.onend = () => { if (sequence.current === token) { setStatus('idle'); setActive(''); utterance.current=null } }
    next.onerror = () => { if (sequence.current === token) { setStatus('idle'); setActive(''); setError('朗读未能播放，请再点一次'); utterance.current=null } }
    utterance.current = next; setActive(id); setStatus('playing')
    try { synth.speak(next) } catch { stop(); setError('朗读未能播放，请再点一次') }
  }
  const replay = (id:string, content:string) => { stop(); /* React state is not reset synchronously, so force a fresh utterance by deferring to a dedicated restart. */ 
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { setError('当前设备不支持英语朗读'); return }
    const synth=window.speechSynthesis
    const token=++sequence.current
    const next=new SpeechSynthesisUtterance(content);next.lang='en-US';next.rate=rate
    const available=synth.getVoices().filter(v=>/^en([-_]|$)/i.test(v.lang))
    const chosen=available.find(v=>v.voiceURI===voice)||available.find(v=>v.lang==='en-US'&&v.localService)||available.find(v=>v.lang==='en-US')||available[0]
    if(chosen){next.voice=chosen;next.lang=chosen.lang}
    next.onend=()=>{if(sequence.current===token){setStatus('idle');setActive('');utterance.current=null}}
    next.onerror=()=>{if(sequence.current===token){setStatus('idle');setActive('');setError('朗读未能播放，请再点一次');utterance.current=null}}
    utterance.current=next;setActive(id);setStatus('playing');setError('')
    try{synth.speak(next)}catch{stop();setError('朗读未能播放，请再点一次')}
  }
  return { status,active,rate,voices,voice,error,play,replay,stop,setRate:(v:number)=>{stop();setRate(v)},setVoice:(v:string)=>{stop();setVoice(v)} }
}
