import {useEffect,useState,useRef} from 'react'
import {colourCells,type WordMatching} from './word-bank'
type Props={question:WordMatching;matches:number[];onChange?:(matches:number[])=>void;review?:boolean}
const palette=['#f49c9b','#f4b477','#f7d86e','#91d0ab','#8bc7ed','#c5adea']
const names=['粉红','橙色','黄色','绿色','蓝色','紫色']
const key='shine-plan:worksheet:day8-page90:original'
const heart='M0 49 C-15 34 -54 6 -54 -28 C-54 -62 -20 -65 0 -27 C20 -65 54 -62 54 -28 C54 6 15 34 0 49 Z'
export function ColourWorksheetBoard({matches,onChange,review=false}:Props){
 const tap=useRef<{x:number;y:number;id:number;index:number}|null>(null)
 const [src,setSrc]=useState('/assets/listening/worksheets/day8-page90.jpeg')
 const [failed,setFailed]=useState(false),[loaded,setLoaded]=useState(false),[colour,setColour]=useState(3),[history,setHistory]=useState<number[][]>([])
 useEffect(()=>{try{const saved=localStorage.getItem(key);if(saved){setSrc(saved);setFailed(false)}}catch{}},[])
 function paint(i:number){if(review||!onChange)return;const next=colourCells.map((_,j)=>matches[j]??0);if(next[i]===colour)return;setHistory(h=>[...h,next.slice()]);next[i]=colour;onChange(next)
  if(typeof window!=='undefined'&&'speechSynthesis' in window){try{window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(colourCells[i].word);u.lang='en-US';u.rate=.75;window.speechSynthesis.speak(u)}catch{}}
 }
 useEffect(()=>()=>{if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel()},[])
 return <div className="homework-colour-content">
 {!review&&<div className="homework-palette" style={{display:'flex',justifyContent:'center',gap:8,margin:'4px 0 12px',flexWrap:'wrap'}}>{palette.map((c,i)=><button key={c} type="button" aria-label={names[i]} aria-pressed={colour===i+1} onClick={()=>setColour(i+1)} style={{background:c,width:32,height:32,borderRadius:'50%',border:'2px solid white',boxShadow:colour===i+1?'0 0 0 2px #3499e3':'0 1px 4px #c8d7dd'}}/>)}<button type="button" aria-pressed={colour===0} onClick={()=>setColour(0)} className="word-match-reset">橡皮擦</button></div>}
 {failed&&!loaded?<div style={{padding:16,textAlign:'center'}}><p>首次使用请选择教材第90页原图（IMG_0908.jpeg）。</p><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{const v=String(reader.result);setLoaded(false);setFailed(false);setSrc(v);try{localStorage.setItem(key,v)}catch{}};reader.readAsDataURL(f)}}/></div>:<div className="word-match-board" style={{position:'relative',display:'block',width:'100%',overflow:'hidden',borderRadius:8}}>
 <img src={src} alt="Day 8 第90页原图" draggable={false} onLoad={()=>setLoaded(true)} onError={()=>{setLoaded(false);setFailed(true)}} style={{display:'block',width:'100%',height:'auto'}}/>
 {loaded&&<svg viewBox="0 0 1024 1444" preserveAspectRatio="none" style={{position:'absolute',inset:0,width:'100%',height:'100%',mixBlendMode:'multiply',pointerEvents:'none'}}>
 {colourCells.map((cell,i)=><path key={i} d={heart} transform={'translate('+cell.x+' '+(cell.y+(cell.r%2===1?3:0))+') rotate('+(cell.r%2===1?180:0)+') scale(.94 .93)'} fill={matches[i]>0?palette[matches[i]-1]:'transparent'} fillOpacity=".75" role={review?undefined:'button'} tabIndex={review?undefined:0} aria-label={cell.word+'，第'+(cell.r+1)+'行第'+(cell.c+1)+'个爱心'} onPointerDown={e=>{if(!review&&e.isPrimary&&e.button===0)tap.current={x:e.clientX,y:e.clientY,id:e.pointerId,index:i}}} onPointerMove={e=>{const t=tap.current;if(t&&Math.hypot(e.clientX-t.x,e.clientY-t.y)>8)tap.current=null}} onPointerCancel={()=>{tap.current=null}} onPointerUp={e=>{const t=tap.current;tap.current=null;if(t&&t.id===e.pointerId&&t.index===i&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<=8)paint(i)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();paint(i)}}} style={{pointerEvents:review?'none':'all',cursor:review?'default':'pointer',touchAction:'pan-y'}}/>)}</svg>}
 </div>}
 {!review&&<div className="word-match-footer" style={{display:'flex',justifyContent:'space-between',gap:8,marginTop:10}}><span>已涂色 {matches.filter(v=>v>0).length} 个</span><button className="word-match-reset" type="button" disabled={!history.length} onClick={()=>{onChange?.(history[history.length-1]);setHistory(h=>h.slice(0,-1))}}>撤销</button><button className="word-match-reset" type="button" disabled={!matches.some(v=>v>0)} onClick={()=>{setHistory(h=>[...h,matches.slice()]);onChange?.(colourCells.map(()=>0))}}>清空</button></div>}
 </div>
}
