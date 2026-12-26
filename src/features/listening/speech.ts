import { useCallback, useEffect, useRef, useState } from 'react'
type PlayerStatus = 'idle' | 'playing' | 'paused'
export function useSpeechPlayer() {
  const [status,setStatus] = useState<PlayerStatus>('idle')
  const [active,setActive] = useState('')
  const [rate,setRate] = useState(1)
  const [error,setError] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  const currentId = useRef('')
  const token = useRef(0)
  const stop = useCallback(() => {
    token.current++
    const a=audio.current
    if(a){a.onended=null;a.onerror=null;a.pause();a.removeAttribute('src');a.load()}
    audio.current=null;currentId.current='';setStatus('idle');setActive('')
  },[])
  useEffect(()=>{
    const hidden=()=>{if(document.visibilityState==='hidden')stop()}
    document.addEventListener('visibilitychange',hidden)
    return ()=>{document.removeEventListener('visibilitychange',hidden);stop()}
  },[stop])
  const start=(id:string)=>{
    stop();setError('')
    if(!/^u5-amy-01(?:-q[1-5](?:-evidence)?)?$/.test(id)){setError('此练习音频尚未生成');return}
    const seq=token.current
    const a=new Audio('/assets/listening/audio/u5-amy-01/'+id+'.mp3')
    audio.current=a;currentId.current=id;a.playbackRate=rate
    a.onended=()=>{if(token.current===seq)stop()}
    const failed=()=>{if(token.current===seq){stop();setError('音频未能播放，请检查网络后重试')}}
    a.onerror=failed;setActive(id);setStatus('playing')
    void a.play().catch(failed)
  }
  const play=(id:string,_content:string)=>{
    const a=audio.current
    if(currentId.current===id&&a){
      if(!a.paused){a.pause();setStatus('paused');return}
      const seq=token.current
      setStatus('playing');void a.play().catch(()=>{if(token.current===seq){stop();setError('音频未能播放，请再点一次')}});return
    }
    start(id)
  }
  return {status,active,rate,error,play,replay:(id:string,_content:string)=>start(id),stop,setRate:(v:number)=>{setRate(v);if(audio.current)audio.current.playbackRate=v}}
}
