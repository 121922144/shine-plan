import { useCallback, useEffect, useRef, useState } from 'react'
import { pilotAudioReady } from './pilot-audio-ready'
import { wordAudioReady } from './word-audio-ready'
import { microAudioReady } from './micro-audio-ready'
import { wordSlowAudioReady } from './word-slow-audio-ready'
import { wordPictureAudioReady } from './word-picture-audio-ready'

type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused'
const LOAD_TIMEOUT = 10000
function slowWordAudio(id: string, content?: string) {
  const clip = wordSlowAudioReady[id] ?? (id.endsWith('-slow') ? wordPictureAudioReady[id] : undefined)
  return clip && (content === undefined || content === clip.text) ? clip : null
}
function setMediaRate(a: HTMLAudioElement, speed: number) {
  a.defaultPlaybackRate = speed
  a.playbackRate = speed
}
function audioUrl(id: string, content?: string) {
  const slow = slowWordAudio(id,content)
  if (slow) return '/assets/listening/audio/words/'+slow.file
  const picture = wordPictureAudioReady[id.replace(/-slow$/, '')]
  if (picture && (content === undefined || content === picture.text)) return '/assets/listening/audio/words/'+picture.file
  const clip = microAudioReady[id.replace(/-slow$/, '')]
  if (clip && (content === undefined || content === clip.text)) return '/assets/listening/audio/micro/'+clip.file
  const word = wordAudioReady[id.replace(/-slow$/, '')]
  if (word && (content === undefined || content === word.text)) return '/assets/listening/audio/words/'+word.file

  const pilot = id.match(/^(all-pilot-0[1-6])(?:-q[1-5](?:-evidence)?)?$/)?.[1]
  const folder = pilot && pilotAudioReady.includes(pilot) ? pilot
    : /^u5-amy-01(?:-q[1-5](?:-evidence)?)?$/.test(id) ? 'u5-amy-01' : null
  return folder ? '/assets/listening/audio/'+folder+'/'+id+'.mp3'+(pilot === 'all-pilot-04' || /^u5-amy-01-q[1-5]$/.test(id) ? '?v=2' : '') : null
}

export function useSpeechPlayer() {
  const [status,setStatus] = useState<PlayerStatus>('idle')
  const [active,setActive] = useState('')
  const [rate,setRate] = useState(1)
  const [error,setError] = useState('')
  const [failedId,setFailedId] = useState('')
  const statusRef = useRef<PlayerStatus>('idle')
  const rateRef = useRef(1)
  const audio = useRef<HTMLAudioElement | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const spokenText = useRef('')
  const currentId = useRef('')
  const token = useRef(0)
  const playVersion = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const objectUrl = useRef<string | null>(null)
  const cache = useRef(new Map<string, Blob>())
  const cacheExercise = useRef('')
  const clearTimer = useCallback(() => { window.clearTimeout(timer.current); timer.current = undefined }, [])
  const changeStatus = useCallback((next: PlayerStatus) => {
    statusRef.current = next; setStatus(next)
  }, [])
  const stop = useCallback(() => {
    token.current++; playVersion.current++; clearTimer()
    const a=audio.current
    audio.current=null
    if(a){
      a.onended=null; a.onerror=null; a.onplaying=null; a.onwaiting=null; a.onstalled=null; a.onloadedmetadata=null
      a.pause(); a.removeAttribute('src'); a.load()
    }
    if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current=null}
    if (utterance.current) {
      utterance.current.onend=null; utterance.current.onerror=null; utterance.current.onstart=null; utterance.current.onresume=null
      utterance.current=null
      if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel()
    }
    spokenText.current='';currentId.current='';changeStatus('idle');setActive('');setError('');setFailedId('')
  },[changeStatus,clearTimer])
  useEffect(()=>{
    const hidden=()=>{if(document.visibilityState==='hidden')stop()}
    document.addEventListener('visibilitychange',hidden)
    return ()=>{document.removeEventListener('visibilitychange',hidden);stop();cache.current.clear()}
  },[stop])

  // Download complete MP3 files for only the current exercise. Fetch has no Range
  // header; keep the existing service-worker bypass for Safari media range requests.
  const preload = useCallback((exerciseId: string, questionIds: string[]) => {
    if(cacheExercise.current!==exerciseId){cache.current.clear();cacheExercise.current=exerciseId}
    const controller = new AbortController()
    const urls = [exerciseId,...questionIds,...questionIds.map(id=>id+'-evidence')].map(id=>audioUrl(id)).filter((url):url is string=>!!url)
    async function run() {
      for(const url of urls){
        if(controller.signal.aborted)return
        if(cache.current.has(url))continue
        const request = new AbortController()
        const cancel = () => request.abort()
        controller.signal.addEventListener('abort',cancel,{once:true})
        const deadline = window.setTimeout(cancel,LOAD_TIMEOUT)
        try {
          const response = await fetch(url,{signal:request.signal})
          if(!response.ok || response.status===206)continue
          const blob = await response.blob()
          if(!controller.signal.aborted && !request.signal.aborted && cacheExercise.current===exerciseId && blob.size>0 && /^(audio\/|application\/octet-stream)/i.test(blob.type)) {
            cache.current.set(url,blob)
          }
        } catch { /* Playback can still use its original URL; preload failures are silent. */ }
        finally {window.clearTimeout(deadline);controller.signal.removeEventListener('abort',cancel)}
      }
    }
    void run()
    return () => controller.abort()
  },[])

  const fail = (seq:number,message:string) => {
    if(token.current!==seq)return
    const id=currentId.current
    stop();setFailedId(id);setError(message)
  }
  const waitForPlayback = (seq:number) => {
    if(token.current!==seq)return
    changeStatus('loading')
    // Repeated waiting/stalled events must not extend the same timeout indefinitely.
    if(timer.current===undefined)timer.current=window.setTimeout(()=>{
      fail(seq,'音频加载超时，请点击重试')
    },LOAD_TIMEOUT)
  }
  const markPlaying = (seq:number) => {
    if(token.current!==seq || statusRef.current==='paused')return
    clearTimer();changeStatus('playing')
  }
  const playMedia = (a:HTMLAudioElement,seq:number) => {
    const version=++playVersion.current
    waitForPlayback(seq)
    // Call play synchronously inside the tap handler, even if prefetch is not
    // finished, so iOS Safari's user-activation requirement is preserved.
    const rejected=()=>{if(playVersion.current===version)fail(seq,'音频未能播放，请检查网络后重试')}
    try {void a.play().catch(rejected)} catch {rejected()}
  }

  const start=(id:string,content:string,speed=rateRef.current)=>{
    stop()
    const seq=token.current
    const url=audioUrl(id,content)
    currentId.current=id;setActive(id)
    if(!url && (/^all-pilot-0[1-6](?:-q[1-5](?:-evidence)?)?$/.test(id) || id.startsWith('word-') || id.startsWith('micro-'))){
      if (typeof window.speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
        fail(seq,'当前设备不支持英语语音朗读');return
      }
      const synth=window.speechSynthesis
      const u=new SpeechSynthesisUtterance(id.startsWith('micro-') ? content.replace(/^(Andy|Amy):\s*/gm,'') : content)
      u.lang='en-US';u.rate=id.startsWith('word-') ? speed*.88 : speed
      const voices=synth.getVoices()
      const voice=voices.find(v=>v.lang.toLowerCase()==='en-us'&&v.localService) || voices.find(v=>v.lang.toLowerCase()==='en-us') || voices.find(v=>v.lang.toLowerCase().startsWith('en'))
      if(voice){u.voice=voice;u.lang=voice.lang}
      utterance.current=u;spokenText.current=content
      u.onstart=()=>markPlaying(seq);u.onresume=()=>markPlaying(seq)
      u.onend=()=>{if(token.current===seq){utterance.current=null;stop()}}
      u.onerror=()=>fail(seq,'英语语音未能播放，请重试')
      waitForPlayback(seq)
      try { synth.speak(u) } catch { fail(seq,'英语语音未能播放，请再点一次') }
      return
    }
    if(!url){fail(seq,'此练习音频尚未生成');return}
    const a=new Audio()
    audio.current=a;a.preload='auto'
    const blob=cache.current.get(url)
    if(blob)objectUrl.current=URL.createObjectURL(blob)
    a.onended=()=>{if(token.current===seq)stop()}
    a.onerror=()=>{if(blob)cache.current.delete(url);fail(seq,'音频未能播放，请检查网络后重试')}
    a.onplaying=()=>markPlaying(seq)
    a.onwaiting=()=>{if(token.current===seq && !a.paused && statusRef.current!=='paused')waitForPlayback(seq)}
    a.onstalled=()=>{if(token.current===seq && statusRef.current==='loading')waitForPlayback(seq)}
    a.src=objectUrl.current || url
    // Dedicated slow audio is already retimed; do not slow it twice.
    setMediaRate(a, slowWordAudio(id,content) ? 1 : speed)
    a.onloadedmetadata=()=>{if(token.current===seq) a.playbackRate=a.defaultPlaybackRate}
    playMedia(a,seq)
  }
  const play=(id:string,content:string,speed=rateRef.current)=>{
    if(currentId.current===id){
      // Synchronous ref prevents double taps before React has rendered the spinner.
      if(statusRef.current==='loading')return
      const u=utterance.current
      const a=audio.current
      if(statusRef.current==='playing'){
        playVersion.current++;clearTimer();changeStatus('paused')
        if(u)window.speechSynthesis.pause()
        else a?.pause()
        return
      }
      if(statusRef.current==='paused'){
        if(u){
          if(u.rate!==(id.startsWith('word-') ? speed*.88 : speed)){start(id,content,speed);return}
          waitForPlayback(token.current);window.speechSynthesis.resume();return
        }
        if(a){setMediaRate(a,slowWordAudio(id,content)?1:speed);playMedia(a,token.current);return}
      }
    }
    start(id,content,speed)
  }
  return {status,active,rate,error,failedId,preload,play,replay:(id:string,content:string)=>{
    if(currentId.current===id&&statusRef.current==='loading')return
    start(id,content)
  },stop,setRate:(v:number)=>{
    rateRef.current=v;setRate(v)
    if(audio.current)setMediaRate(audio.current,slowWordAudio(currentId.current)?1:v)
    if(utterance.current&&statusRef.current==='playing'&&utterance.current.rate!==(currentId.current.startsWith('word-') ? v*.88 : v))start(currentId.current,spokenText.current,v)
  }}
}
