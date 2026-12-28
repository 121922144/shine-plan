import { useCallback, useEffect, useRef, useState } from 'react'
import { pilotAudioReady } from './pilot-audio-ready'
type PlayerStatus = 'idle' | 'playing' | 'paused'
export function useSpeechPlayer() {
  const [status,setStatus] = useState<PlayerStatus>('idle')
  const [active,setActive] = useState('')
  const [rate,setRate] = useState(1)
  const [error,setError] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const spokenText = useRef('')
  const currentId = useRef('')
  const token = useRef(0)
  const stop = useCallback(() => {
    token.current++
    const a=audio.current
    if(a){a.onended=null;a.onerror=null;a.pause();a.removeAttribute('src');a.load()}
    if (utterance.current) {
      utterance.current.onend = null; utterance.current.onerror = null
      utterance.current = null
      if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel()
    }
    spokenText.current='';audio.current=null;currentId.current='';setStatus('idle');setActive('')
  },[])
  useEffect(()=>{
    const hidden=()=>{if(document.visibilityState==='hidden')stop()}
    document.addEventListener('visibilitychange',hidden)
    return ()=>{document.removeEventListener('visibilitychange',hidden);stop()}
  },[stop])
  const start=(id:string,content:string,speed=rate)=>{
    stop();setError('')
    // Keep approved audio intact; prefer verified static recordings for all new exercises.
    const pilot = id.match(/^(all-pilot-0[1-6])(?:-q[1-5](?:-evidence)?)?$/)?.[1]
    const staticPilot = pilot && pilotAudioReady.includes(pilot)
    if (pilot && !staticPilot) {
      if (typeof window.speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
        setError('当前设备不支持英语语音朗读，请使用支持语音朗读的浏览器');return
      }
      const synth=window.speechSynthesis
      const u=new SpeechSynthesisUtterance(content)
      u.lang='en-US';u.rate=speed
      const voices=synth.getVoices()
      const voice=voices.find(v=>v.lang.toLowerCase()==='en-us'&&v.localService) || voices.find(v=>v.lang.toLowerCase()==='en-us') || voices.find(v=>v.lang.toLowerCase().startsWith('en'))
      if(voice){u.voice=voice;u.lang=voice.lang}
      const seq=token.current
      utterance.current=u;spokenText.current=content;currentId.current=id
      u.onend=()=>{if(token.current===seq){utterance.current=null;stop()}}
      u.onerror=()=>{if(token.current===seq){stop();setError('英语语音未能播放，请检查设备语音设置后重试')}}
      setActive(id);setStatus('playing')
      try { synth.speak(u) } catch { stop();setError('英语语音未能播放，请再点一次') }
      return
    }
    if(!staticPilot && !/^u5-amy-01(?:-q[1-5](?:-evidence)?)?$/.test(id)){setError('此练习音频尚未生成');return}
    const seq=token.current
    const a=new Audio('/assets/listening/audio/'+(staticPilot ? pilot : 'u5-amy-01')+'/'+id+'.mp3'+(pilot === 'all-pilot-04' ? '?v=2' : ''))
    audio.current=a;currentId.current=id;a.playbackRate=speed
    a.onended=()=>{if(token.current===seq)stop()}
    const failed=()=>{if(token.current===seq){stop();setError('音频未能播放，请检查网络后重试')}}
    a.onerror=failed;setActive(id);setStatus('playing')
    void a.play().catch(failed)
  }
  const play=(id:string,content:string)=>{
    const u=utterance.current
    if(currentId.current===id&&u){
      if(status==='playing'){window.speechSynthesis.pause();setStatus('paused');return}
      if(u.rate!==rate){start(id,content);return}
      window.speechSynthesis.resume();setStatus('playing');return
    }
    const a=audio.current
    if(currentId.current===id&&a){
      if(!a.paused){a.pause();setStatus('paused');return}
      const seq=token.current
      setStatus('playing');void a.play().catch(()=>{if(token.current===seq){stop();setError('音频未能播放，请再点一次')}});return
    }
    start(id,content)
  }
  return {status,active,rate,error,play,replay:(id:string,content:string)=>start(id,content),stop,setRate:(v:number)=>{
    setRate(v)
    if(audio.current)audio.current.playbackRate=v
    if(utterance.current&&status==='playing'&&utterance.current.rate!==v)start(currentId.current,spokenText.current,v)
  }}
}
