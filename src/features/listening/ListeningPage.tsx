'use client'
import { useEffect, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Clock3, Headphones, History, Pause, Play, RotateCcw, Star, Volume2, X } from 'lucide-react'
import { exercises, textbook, unitFor, isRevision, exerciseFor, type Exercise, type UnitId } from './bank'
import { completed, recommendation, wrongExercises, score, storageKey, readListening, type ListeningState, type Attempt, type Answers } from './state'
import { useSpeechPlayer } from './speech'
import './listening.css'

type Filter = 'today' | 'all' | 'unit' | 'revision' | 'history' | 'wrong'
type Screen = { kind: 'list' } | { kind: 'practice'; exercise: Exercise } | { kind: 'result'; exercise: Exercise; attempt: Attempt }
function Art({ index }: { index: number }) {
  return <span aria-hidden="true" className="listening-art" style={{ backgroundPosition: `${index * 25}% center` }} />
}
function unitBadge(e: Exercise) { return isRevision(e.unitId) ? '综合' : unitFor(e.unitId).label }
function scrollTop() { document.querySelector('.phone-frame > .page-content')?.scrollTo({ top: 0 }) }
function label(value: boolean | undefined) { return value === true ? 'True · 正确' : value === false ? 'False · 错误' : '未作答' }
export default function ListeningPage({ accountId, day, onNotify }: { accountId: string; day: string; onNotify: (s: string) => void }) {
  const key = storageKey(accountId)
  const [state, setState] = useState<ListeningState>(() => readListening(key))
  const [filter,setFilter] = useState<Filter>('today')
  const [unit,setUnit] = useState<UnitId | ''>('')
  const [screen,setScreen] = useState<Screen>({ kind: 'list' })
  const player = useSpeechPlayer()
  const save = (next: ListeningState) => { setState(next); try { localStorage.setItem(key, JSON.stringify(next)) } catch { onNotify('本机存储不足，本次学习记录可能无法保存') } }
  useEffect(() => {
    // Retain the same daily recommendation after submission or a reload.
    const r = recommendation(state,day)
    if (state.recommendation?.day !== day || state.recommendation.exerciseId !== r.id) {
      const next = { ...state, recommendation: { day, exerciseId: r.id } }
      setState(next); try { localStorage.setItem(key,JSON.stringify(next)) } catch { /* keep visible state */ }
    }
  }, [day, key])
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === key) setState(readListening(key)) }
    window.addEventListener('storage',sync); return () => window.removeEventListener('storage',sync)
  },[key])
  const open = (e:Exercise) => { player.stop(); setScreen({kind:'practice',exercise:e}); scrollTop() }
  const back = () => { player.stop(); setScreen({kind:'list'}); scrollTop() }
  const select = (value:Filter) => { setFilter(value); setUnit('') }
  const daily = recommendation(state,day)
  const wrong = wrongExercises(state)
  const wrongTotal = wrong.reduce((n,x)=>n+x.wrongCount,0)
  const doneToday = state.attempts.some(a=>a.day===day)
  const completedCount = exercises.filter(e=>completed(state,e)).length
  const nextCandidates = exercises.filter(e=>e.id!==daily.id&&!completed(state,e)&&!isRevision(e.unitId)).slice(0,2)
  const revision = exercises.find(e=>isRevision(e.unitId)&&!completed(state,e))
  const todayItems = [daily,...nextCandidates,...(revision&&revision.id!==daily.id?[revision]:[])]
  const visible = filter==='today' ? todayItems : filter==='all' ? exercises : filter==='unit' ? exercises.filter(e=>!isRevision(e.unitId)&&(!unit||e.unitId===unit)) : filter==='revision' ? exercises.filter(e=>isRevision(e.unitId)&&(!unit||e.unitId===unit)) : filter==='wrong' ? wrong.map(x=>x.exercise) : []
  if (screen.kind === 'practice') {
    const e=screen.exercise, answers=state.drafts[e.id] || {}, count=e.questions.filter(q=>typeof answers[q.id]==='boolean').length
    const choose=(id:string,value:boolean)=>save({...state,drafts:{...state.drafts,[e.id]:{...answers,[id]:value}}})
    const submit=()=>{
      if(count!==e.questions.length)return
      player.stop()
      const attempt:Attempt={id:typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2),exerciseId:e.id,exerciseVersion:e.version,answers:{...answers},completedAt:Date.now(),day,correctCount:score(e,answers)}
      const drafts={...state.drafts};delete drafts[e.id]
      save({...state,drafts,attempts:[...state.attempts,attempt]})
      setScreen({kind:'result',exercise:e,attempt});scrollTop()
    }
    const isPlaying=player.active===e.id && player.status==='playing'
    return <section className="schedule-page listening-page listening-practice">
      <header className="listening-subhead"><button type="button" onClick={back} aria-label="返回练习列表"><ChevronLeft /></button><h1>听力练习</h1><span>{count} / 5</span></header>
      <div className="listening-sticky-player">
        <div className="listening-practice-title"><small>{unitFor(e.unitId).label} · {unitFor(e.unitId).theme}</small><h2>{e.title}</h2></div>
        <div className="listening-player">
          <Art index={0} /><div className="listening-player-copy"><strong>听短文，判断对错</strong><small>{player.active===e.id?player.status==='paused'?'已暂停':'正在播放…':'点击播放，可反复听'}</small></div>
          <button type="button" className="listening-play" onClick={()=>player.play(e.id,e.passage)} aria-label={isPlaying?'暂停短文':'播放短文'}>{isPlaying?<Pause />:<Play />}</button>
          <button type="button" className="listening-icon-button" onClick={()=>player.replay(e.id,e.passage)} aria-label="重新播放短文"><RotateCcw /></button>
          <div className="listening-audio-options"><button type="button" aria-pressed={player.rate===0.75} onClick={()=>player.setRate(0.75)}>慢速</button><button type="button" aria-pressed={player.rate===0.95} onClick={()=>player.setRate(0.95)}>标准</button>
          {player.voices.length>0&&<select aria-label="英语语音" value={player.voice} onChange={event=>player.setVoice(event.target.value)}><option value="">默认英语语音</option>{player.voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}</select>}</div>
          {player.error&&<p role="alert" className="listening-error">{player.error}</p>}
        </div>
        <div className="listening-question-nav">{e.questions.map((q,i)=><button key={q.id} type="button" aria-label={'第'+(i+1)+'题'} className={typeof answers[q.id]==='boolean'?'answered':''} onClick={()=>document.getElementById(q.id)?.scrollIntoView({block:'start',behavior:'smooth'})}>{i+1}</button>)}</div>
      </div>
      <div className="listening-question-list">{e.questions.map((q,i)=><article key={q.id} id={q.id} className="listening-question">
        <header><span>第 {i+1} 题</span><button type="button" className="listening-icon-button" aria-label={'朗读第'+(i+1)+'题'} onClick={()=>player.play(q.id,q.statement)}>{player.active===q.id&&player.status==='playing'?<Pause/>:<Volume2/>}</button></header>
        <p lang="en">{q.statement}</p>{q.notes?.length ? <small>{q.notes.map(n=>n.word+'（'+n.meaning+'）').join(' · ')}</small> : null}
        <div className="listening-options">{[true,false].map(v=><button type="button" key={String(v)} aria-pressed={answers[q.id]===v} onClick={()=>choose(q.id,v)}>{v?<Check/>:<X/>}<strong>{v?'True':'False'}</strong><span>{v?'正确':'错误'}</span></button>)}</div>
      </article>)}</div>
      <button className="listening-primary" type="button" disabled={count!==e.questions.length} onClick={submit}>提交答案（{count}/5）</button>
    </section>
  }
  if(screen.kind==='result') {
    const {exercise:e,attempt:a}=screen
    const next=exercises.find(x=>x.id!==e.id&&!completed(state,x))
    return <section className="schedule-page listening-page listening-result">
      <header className="listening-subhead"><button type="button" onClick={back} aria-label="返回练习列表"><ChevronLeft/></button><h1>练习完成</h1><span /></header>
      <div className="listening-result-hero"><Art index={3}/><h2>今天又进步了一点！</h2><strong>{a.correctCount} / 5</strong><p>正确率 {a.correctCount*20}% · 认真听完就很棒</p></div>
      <h2 className="listening-heading">答题回顾</h2>
      {e.questions.map((q,i)=><details key={q.id} className="listening-question" open={a.answers[q.id]!==q.answer?true:undefined}><summary><span>{i+1}. {q.statement}</span><span className={a.answers[q.id]===q.answer?'correct':'incorrect'}>{a.answers[q.id]===q.answer?<Check/>:'再听听'}</span></summary><p className="listening-explanation">你的答案：{label(a.answers[q.id])}<br/>正确答案：{label(q.answer)}</p><p className="listening-evidence"><button type="button" className="listening-icon-button" aria-label="朗读原文依据" onClick={()=>player.play(q.id+'-evidence',q.evidence)}><Volume2/></button>{q.evidence}</p><p className="listening-explanation">{q.explanation}</p></details>)}
      <article className="listening-question"><header><h2>听力原文</h2><button type="button" className="listening-icon-button" aria-label="朗读原文" onClick={()=>player.play(e.id,e.passage)}><Volume2/></button></header><p lang="en">{e.passage}</p><h2>中文翻译</h2><p className="listening-explanation">{e.translation}</p></article>
      {player.error&&<p role="alert" className="listening-error">{player.error}</p>}
      <div className="listening-result-actions"><button type="button" className="listening-secondary" onClick={()=>open(e)}>重新练习</button><button type="button" className="listening-primary" onClick={()=>next?open(next):back()}>{next?'下一篇练习':'返回列表'}</button></div>
    </section>
  }
  const heading = filter==='today'?'今日推荐':filter==='all'?'全部练习':filter==='unit'?'单元练习':filter==='revision'?'综合练习':filter==='history'?'历史记录':'错题复习'
  return <section className="schedule-page listening-page">
    <div className="schedule-banner listening-banner"><img src="/assets/listening/banner-v2.webp" alt="英语听力小屋" width={716} height={232} /></div>
    <div className="listening-content">
      <div className="listening-toolbar"><h1>{heading}</h1><div className="listening-segment" aria-label="练习范围"><button type="button" aria-pressed={filter==='today'} onClick={()=>select('today')}>今天</button><button type="button" aria-pressed={filter==='all'} onClick={()=>select('all')}>全部</button></div></div>
      <div className="listening-shortcuts">
        <button type="button" aria-pressed={filter==='unit'} onClick={()=>select('unit')}><Headphones/>单元练习</button>
        <button type="button" aria-pressed={filter==='revision'} onClick={()=>select('revision')}><Star/>综合练习</button>
        <button type="button" aria-pressed={filter==='history'} onClick={()=>select('history')}><History/>历史记录</button>
      </div>
      {(filter==='unit'||filter==='revision')&&<div className="listening-unit-filter" aria-label="教材单元"><button type="button" aria-pressed={!unit} onClick={()=>setUnit('')}>全部</button>{textbook.units.filter(u=>filter==='revision'?isRevision(u.id):!isRevision(u.id)).map(u=><button key={u.id} type="button" aria-pressed={unit===u.id} onClick={()=>setUnit(u.id)}>{u.label}</button>)}</div>}
      {filter==='all'&&<p className="listening-progress">一年级上册 · 已完成 {completedCount}/{exercises.length} 篇</p>}
      {filter==='today'&&doneToday&&<p className="listening-progress">今天的听力已完成，继续练习也很棒！</p>}
      <div className="listening-list">
        {visible.map(e=>{
          const draft=state.drafts[e.id]||{}
          const inProgress=e.questions.some(q=>typeof draft[q.id]==='boolean')
          const done=completed(state,e)
          const status=inProgress?'进行中':done?'已完成':'未练习'
          return <button key={e.id} type="button" className="listening-card" onClick={()=>open(e)} aria-label={e.title+'，'+status}>
            <span className="listening-unit">{unitBadge(e)}</span><Art index={e.icon}/>
            <span className="listening-card-copy"><strong>{e.title}</strong><small><Clock3/>5道判断题 · 约{e.minutes}分钟</small></span>
            <span className={'listening-status '+(inProgress?'in-progress':done?'done':'')}>{status}{done&&!inProgress&&<Check/>}</span>
          </button>
        })}
        {filter==='history'&&[...state.attempts].reverse().map(a=>{const e=exerciseFor(a.exerciseId);return e&&e.version===a.exerciseVersion?<button key={a.id} className="listening-card" type="button" onClick={()=>{setScreen({kind:'result',exercise:e,attempt:a});scrollTop()}}><span className="listening-unit">{unitBadge(e)}</span><Art index={e.icon}/><span className="listening-card-copy"><strong>{e.title}</strong><small>{a.day} · {a.correctCount*20}%</small></span><span className="listening-status done">{a.correctCount}/5</span></button>:null})}
        {(filter==='today'||filter==='all')&&<button type="button" className="listening-card" onClick={()=>select('wrong')}><span className="listening-unit">综合</span><Art index={4}/><span className="listening-card-copy"><strong>错题复习</strong><small><Clock3/>最近错题 {wrongTotal} 题</small></span><span className="listening-review">去复习<ChevronRight/></span></button>}
        {filter==='history'&&state.attempts.length===0&&<div className="listening-empty"><Art index={0}/><strong>还没有练习记录</strong><p>听完第一篇小故事，就能在这里看到进步啦！</p><button type="button" className="listening-secondary" onClick={()=>select('today')}>开始练习</button></div>}
        {filter==='wrong'&&wrong.length===0&&<div className="listening-empty"><Art index={3}/><strong>还没有需要复习的错题</strong><p>每一次认真练习都是进步。</p><button type="button" className="listening-secondary" onClick={()=>select('today')}>返回练习</button></div>}
      </div>
    </div>
  </section>
}
