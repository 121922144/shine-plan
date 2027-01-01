import {useEffect,useRef,useState,type PointerEvent} from 'react'
import type {WordMatching} from './word-bank'
import { playAnswerTap } from './answer-sound'
import { WorksheetZoom } from './WorksheetZoom'
type End={side:'left'|'right';index:number}
type Props={question:WordMatching;matches:number[];onChange?:(matches:number[])=>void;review?:boolean}
const key='shine-plan:worksheet:unit6-page85:original'
const ysL=[28,41.6,55.1,68.7,82.3],ysR=[27.5,41.5,54.2,68,81]
const colors=['#3499e3','#e784a3','#73ac80','#e7a64d','#9a8ac7']
const point=(e:End)=>({x:e.side==='left'?48:64,y:(e.side==='left'?ysL:ysR)[e.index]})
const curve=(a:{x:number;y:number},b:{x:number;y:number})=>{const x=(a.x+b.x)/2;return 'M '+a.x+' '+a.y+' C '+x+' '+a.y+', '+x+' '+b.y+', '+b.x+' '+b.y}
export function WorksheetMatchingBoard({question,matches,onChange,review=false}:Props){
 const spec=question.worksheet!
 const [src,setSrc]=useState(spec.image),[failed,setFailed]=useState(false),[loaded,setLoaded]=useState(false),[selected,setSelected]=useState<End|null>(null),[preview,setPreview]=useState<{from:End;x:number;y:number}|null>(null),[message,setMessage]=useState('')
 const root=useRef<HTMLDivElement>(null),drag=useRef<{from:End;x:number;y:number;id:number;moved:boolean}|null>(null),skip=useRef(false)
 useEffect(()=>{try{const saved=localStorage.getItem(key);if(saved){setSrc(saved);setFailed(false)}}catch{}},[])
 const connected=question.words.filter((_,i)=>matches[i]>=0&&matches[i]<spec.labels.length).length
 function pair(a:End,b:End){if(review||!onChange||a.side===b.side)return;const l=a.side==='left'?a.index:b.index,r=a.side==='right'?a.index:b.index;const next=question.words.map((_,i)=>matches[i]??-1);if(next[l]===r)next[l]=-1;else{for(let i=0;i<next.length;i++)if(next[i]===r)next[i]=-1;next[l]=r}onChange(next);setSelected(null)}
 function choose(e:End,detail:number){if(skip.current&&detail!==0){skip.current=false;return}skip.current=false;if(review||!onChange)return;playAnswerTap();if(selected&&selected.side!==e.side){pair(selected,e);return}setSelected(selected?.side===e.side&&selected.index===e.index?null:e)}
 function start(e:PointerEvent<HTMLButtonElement>,from:End){if(review||!e.isPrimary||e.button!==0)return;skip.current=false;drag.current={from,x:e.clientX,y:e.clientY,id:e.pointerId,moved:false}}
 function move(e:PointerEvent<HTMLButtonElement>){const d=drag.current,r=root.current?.getBoundingClientRect();if(!d||!r||d.id!==e.pointerId)return;if(!d.moved){const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dy)>9&&Math.abs(dy)>=Math.abs(dx)){skip.current=true;drag.current=null;return}if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.5)return;d.moved=true;e.currentTarget.setPointerCapture(e.pointerId)};setSelected(d.from);setPreview({from:d.from,x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))})}
 function finish(e:PointerEvent<HTMLButtonElement>){const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;setPreview(null);if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>8)skip.current=true;if(d.moved){skip.current=true;const t=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-worksheet-side]');const s=t?.dataset.worksheetSide;if(t&&root.current?.contains(t)&&(s==='left'||s==='right')&&s!==d.from.side){playAnswerTap();pair(d.from,{side:s,index:Number(t.dataset.worksheetIndex)})}}}
 function cancel(){if(drag.current)skip.current=true;drag.current=null;setPreview(null)}
 function node(side:End['side'],i:number,label:string){const active=selected?.side===side&&selected.index===i;return <button key={side+i} type="button" aria-label={label} aria-pressed={active} data-worksheet-side={side} data-worksheet-index={i} onPointerDown={e=>start(e,{side,index:i})} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onClick={e=>choose({side,index:i},e.detail)} style={{position:'absolute',top:point({side,index:i}).y+'%',left:side==='left'?'21%':'63%',width:side==='left'?'29%':'18%',height:'10.8%',transform:'translateY(-50%)',background:'transparent',border:0,padding:0,outline:active?'2px solid #3499e3':'none',borderRadius:8,touchAction:'pan-y',cursor:'pointer'}}/>}
 return <>
 {failed&&!loaded?<div style={{padding:16,textAlign:'center'}}><p>首次使用请选择教材第85页原图（IMG_0900.jpeg）。原图不会被修改。</p><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择教材原图" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{const v=String(reader.result);setLoaded(false);setFailed(false);setSrc(v);try{localStorage.setItem(key,v);setMessage('原图已保存到此设备')}catch{setMessage('设备存储不足，下次需重新选择')}};reader.readAsDataURL(f)}}/></div>:<WorksheetZoom onGestureStart={()=>{cancel();skip.current=true}}><div ref={root} className="worksheet-match word-match-board worksheet-zoom-board" style={{position:'relative',display:'block',width:'100%',overflow:'hidden',borderRadius:8,touchAction:'pan-y'}}>
 <img src={src} alt="教材 Unit 6 第85页" draggable={false} onLoad={()=>setLoaded(true)} onError={()=>{setLoaded(false);setFailed(true)}} style={{display:'block',width:'100%',height:'auto'}}/>
 {loaded&&<><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
 {question.words.map((_,i)=>matches[i]>=0&&matches[i]<spec.labels.length&&<path key={i} d={curve(point({side:'left',index:i}),point({side:'right',index:matches[i]}))} stroke={review?(matches[i]===spec.answers[i]?'#42966b':'#d36c63'):colors[i%colors.length]} strokeWidth="2.8" vectorEffect="non-scaling-stroke" fill="none" strokeLinecap="round"/>)}
 {preview&&<path d={curve(point(preview.from),preview)} stroke="#3499e3" strokeWidth="2.5" vectorEffect="non-scaling-stroke" fill="none" strokeLinecap="round" strokeDasharray="4 3"/>}</svg>
 {!review&&<>{question.words.map((w,i)=>node('left',i,w))}{spec.labels.map((w,i)=>node('right',i,w))}</>}</>}
 </div></WorksheetZoom>}
 {message&&<p style={{fontSize:12}}>{message}</p>}{!review&&<div className="word-match-footer"><span aria-live="polite">已连线 {connected} / {question.words.length}</span><button type="button" className="word-match-reset" disabled={!connected&&!selected} onClick={()=>{onChange?.(question.words.map(()=>-1));setSelected(null)}}>重新连线</button></div>}
 </>
}
