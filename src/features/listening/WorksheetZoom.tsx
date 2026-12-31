import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ZoomIn } from 'lucide-react'

const clamp = (n:number, min:number, max:number) => Math.max(min,Math.min(max,n))
const geometry = (touches:TouchList) => {
  const a=touches[0], b=touches[1]
  return { x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2, distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)) }
}

export function WorksheetZoom({children,onGestureStart}:{children:ReactNode;onGestureStart:()=>void}) {
  const viewport=useRef<HTMLDivElement>(null), stage=useRef<HTMLDivElement>(null)
  const current=useRef(1), active=useRef(false), suppressUntil=useRef(0)
  const cancelAnswer=useRef(onGestureStart)
  cancelAnswer.current=onGestureStart
  const [scale,setScale]=useState(1)
  const blocked=()=>active.current||Date.now()<suppressUntil.current

  useEffect(()=>{
    const el=viewport.current, art=stage.current
    if(!el||!art)return
    let pinch:{distance:number;scale:number;u:number;v:number}|null=null
    const begin=(e:TouchEvent)=>{
      if(e.touches.length<2)return
      if(!pinch){
        const m=geometry(e.touches), r=art.getBoundingClientRect()
        if(!r.width||!r.height)return
        pinch={distance:m.distance,scale:current.current,u:clamp((m.x-r.left)/r.width,0,1),v:clamp((m.y-r.top)/r.height,0,1)}
        active.current=true
        cancelAnswer.current()
      }
      if(e.cancelable)e.preventDefault()
    }
    const move=(e:TouchEvent)=>{
      if(e.touches.length<2){if(active.current&&e.cancelable)e.preventDefault();return}
      if(!pinch)begin(e)
      if(!pinch)return
      if(e.cancelable)e.preventDefault()
      const m=geometry(e.touches), next=clamp(pinch.scale*m.distance/pinch.distance,1,2.5)
      current.current=next
      // Resize the real canvas (not just a visual transform) so the image,
      // SVG hotspots, lines and available scrolling share the same geometry.
      art.style.width=next*100+'%'
      const r=art.getBoundingClientRect()
      el.scrollLeft+=r.left+pinch.u*r.width-m.x
      const scroller=el.closest<HTMLElement>('.homework-scroll-content')??el.closest<HTMLElement>('.page-content')
      if(scroller)scroller.scrollTop+=r.top+pinch.v*r.height-m.y
      setScale(next)
    }
    const end=(e:TouchEvent)=>{
      if(!active.current)return
      if(e.cancelable)e.preventDefault()
      if(e.touches.length<2)pinch=null
      if(e.touches.length===0){active.current=false;suppressUntil.current=Date.now()+300}
    }
    const cancel=()=>{pinch=null;active.current=false;suppressUntil.current=Date.now()+300;cancelAnswer.current()}
    el.addEventListener('touchstart',begin,{passive:false})
    el.addEventListener('touchmove',move,{passive:false})
    el.addEventListener('touchend',end,{passive:false})
    el.addEventListener('touchcancel',cancel)
    return ()=>{el.removeEventListener('touchstart',begin);el.removeEventListener('touchmove',move);el.removeEventListener('touchend',end);el.removeEventListener('touchcancel',cancel)}
  },[])

  function reset(){
    current.current=1
    if(stage.current)stage.current.style.width='100%'
    if(viewport.current)viewport.current.scrollLeft=0
    setScale(1)
  }

  return <>
    <div className="worksheet-zoom-toolbar">
      <ZoomIn size={14} aria-hidden="true"/><span>双指缩放 · {Math.round(scale*100)}%</span>
      {scale>1.01&&<button type="button" onClick={reset}>还原</button>}
    </div>
    <div ref={viewport} className="worksheet-zoom-viewport"
      onPointerUpCapture={e=>{if(blocked())e.stopPropagation()}}
      onPointerMoveCapture={e=>{if(blocked())e.stopPropagation()}}
      onClickCapture={e=>{if(blocked()){e.preventDefault();e.stopPropagation()}}}>
      <div ref={stage} className="worksheet-zoom-stage" style={{width:scale*100+'%'}}>{children}</div>
    </div>
  </>
}
