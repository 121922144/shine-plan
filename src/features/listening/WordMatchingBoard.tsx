import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { WordScene } from './WordScene'
import { ColourWorksheetBoard } from './ColourWorksheetBoard'
import { WorksheetMatchingBoard } from './WorksheetMatchingBoard'
import type { WordMatching } from './word-bank'
import { playAnswerTap } from './answer-sound'

const colors = ['#67a9d3', '#ae91d1', '#d5a35d']
const ROW_HEIGHT = 108
const ROW_GAP = 10
const y = (index: number) => ROW_HEIGHT / 2 + index * (ROW_HEIGHT + ROW_GAP)
const line = (x1:number,y1:number,x2:number,y2:number) => {
  const mid=(x1+x2)/2
  return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`
}
type Endpoint = { side: 'left' | 'right'; index: number }
type Props = { question: WordMatching; matches: number[]; onChange?: (matches:number[])=>void; review?: boolean }
export function WordMatchingBoard(props:Props) {return props.question.colouring ? <ColourWorksheetBoard {...props}/> : props.question.worksheet ? <WorksheetMatchingBoard {...props}/> : <PositionMatchingBoard {...props}/>}
function PositionMatchingBoard({question,matches,onChange,review=false}:Props) {
  const [selected,setSelected]=useState<Endpoint|null>(null)
  const [preview,setPreview]=useState<{from:Endpoint;x:number;y:number}|null>(null)
  const svg=useRef<SVGSVGElement>(null)
  const drag=useRef<{from:Endpoint;x:number;y:number;id:number;moved:boolean}|null>(null)
  const skipClick=useRef(false)
  const connected=question.words.filter((_,i)=>question.scenes[matches[i]]).length
  const height=question.words.length*ROW_HEIGHT+Math.max(0,question.words.length-1)*ROW_GAP
  function connect(from:number,to:number) {
    if(review || !onChange) return
    const next=question.words.map((_,i)=>matches[i] ?? -1)
    if(next[from]===to) next[from]=-1
    else {
      for(let i=0;i<next.length;i++) if(next[i]===to) next[i]=-1
      next[from]=to
    }
    onChange(next)
    setSelected(null)
  }
  function pair(a:Endpoint,b:Endpoint) {
    if(a.side===b.side) return
    connect(a.side==='left'?a.index:b.index, a.side==='right'?a.index:b.index)
  }
  function select(endpoint:Endpoint, detail:number) {
    if(review) return
    if(skipClick.current && detail!==0) { skipClick.current=false; return }
    skipClick.current=false
    playAnswerTap()
    if(selected && selected.side!==endpoint.side) { pair(selected,endpoint); return }
    setSelected(selected?.side===endpoint.side && selected.index===endpoint.index ? null : endpoint)
  }
  function start(e:PointerEvent<HTMLButtonElement>,from:Endpoint) {
    if(review || e.button!==0 || !e.isPrimary) return
    skipClick.current=false
    drag.current={from,x:e.clientX,y:e.clientY,id:e.pointerId,moved:false}
  }
  function move(e:PointerEvent<HTMLButtonElement>) {
    const d=drag.current
    if(!d || d.id!==e.pointerId || !svg.current) return
    if(!d.moved) {
      const dx=e.clientX-d.x,dy=e.clientY-d.y
      if(Math.abs(dy)>9 && Math.abs(dy)>=Math.abs(dx)) { skipClick.current=true;drag.current=null;return }
      if(Math.abs(dx)<10 || Math.abs(dx)<Math.abs(dy)*1.5) return
      d.moved=true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setSelected(d.from)
    const r=svg.current.getBoundingClientRect()
    setPreview({from:d.from,x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(height,(e.clientY-r.top)/r.height*height))})
  }
  function finish(e:PointerEvent<HTMLButtonElement>) {
    const d=drag.current
    if(!d || d.id!==e.pointerId) return
    drag.current=null
    setPreview(null)
    if(!d.moved && Math.hypot(e.clientX-d.x,e.clientY-d.y)>8) skipClick.current=true
    if(d.moved) {
      skipClick.current=true
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-match-side][data-match-index]')
      const side=target?.dataset.matchSide
      if(target && (side==='left' || side==='right') && side!==d.from.side && svg.current?.closest('.position-match-board')?.contains(target)) {
        playAnswerTap()
        pair(d.from,{side,index:Number(target.dataset.matchIndex)})
      }
    }
  }
  function cancel(e:PointerEvent<HTMLButtonElement>) { if(drag.current?.id!==e.pointerId) return;drag.current=null;setPreview(null);skipClick.current=true;setSelected(null) }
  function color(i:number) {
    if(review) return question.scenes[matches[i]]?.relation===question.words[i] ? '#42966b' : '#d36c63'
    return colors[i%colors.length]
  }
  function style(i:number):CSSProperties|undefined {
    return i>=0 ? {'--match-color':color(i)} as CSSProperties : undefined
  }
  const isSelected=(side:Endpoint['side'],index:number)=>selected?.side===side && selected.index===index
  return <>
    <div className={`word-match-board position-match-board${review?' word-match-review':''}`} style={{'--match-row':`${ROW_HEIGHT}px`,'--match-gap':`${ROW_GAP}px`} as CSSProperties}>
      <div className="word-match-column">
        {question.words.map((word,i)=>{
          const linked=Boolean(question.scenes[matches[i]])
          return review ? <div key={word} className="word-match-node word-match-word" data-connected={linked} style={linked?style(i):undefined}><span lang="en">{word}</span><span className="word-match-dot"/></div> :
          <button key={word} type="button" className="word-match-node word-match-word" data-match-side="left" data-match-index={i} data-connected={linked} data-selected={isSelected('left',i)} aria-pressed={isSelected('left',i)} style={linked||isSelected('left',i)?style(i):undefined}
            onPointerDown={e=>start(e,{side:'left',index:i})} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel}
            onClick={e=>select({side:'left',index:i},e.detail)}>
            <span lang="en">{word}</span><span className="word-match-dot"/>
          </button>
        })}
      </div>
      <div className="word-match-line-track" style={{height}}>
      <svg ref={svg} className="word-match-lines" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {question.words.map((_,i)=>question.scenes[matches[i]] && <path key={i} d={line(0,y(i),100,y(matches[i]))} fill="none" stroke={color(i)} strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>)}
        {preview && <path d={line(preview.from.side==='left'?0:100,y(preview.from.index),preview.x,preview.y)} fill="none" stroke={preview.from.side==='left'?color(preview.from.index):'#67a9d3'} strokeWidth="3" strokeDasharray="5 4" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>}
      </svg>
      </div>
      <div className="word-match-column">
        {question.scenes.map((scene,i)=>{
          const from=question.words.findIndex((_,index)=>matches[index]===i)
          return review ? <div key={i} className="word-match-node word-match-picture" data-connected={from>=0} style={style(from)}><span className="word-match-dot"/><WordScene scene={scene}/></div> :
          <button key={i} type="button" className="word-match-node word-match-picture" data-match-side="right" data-match-index={i} data-connected={from>=0} data-selected={isSelected('right',i)} aria-pressed={isSelected('right',i)} style={style(from)} aria-label={scene.label}
            onPointerDown={e=>start(e,{side:'right',index:i})} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel}
            onClick={e=>select({side:'right',index:i},e.detail)}>
            <span className="word-match-dot"/><WordScene scene={scene}/>
          </button>
        })}
      </div>
    </div>
    {!review && <div className="word-match-footer"><span aria-live="polite">已连线 {connected} / {question.words.length} · 点击或拖动连线</span><button type="button" className="word-match-reset" disabled={!connected && selected===null} onClick={()=>{onChange?.(question.words.map(()=>-1));setSelected(null)}}>重新连线</button></div>}
  </>
}
