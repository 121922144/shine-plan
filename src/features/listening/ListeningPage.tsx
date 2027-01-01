'use client'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft, BookOpen, ClipboardList, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Headphones, LoaderCircle, Pause, Play, RotateCcw, Star, Volume2, X } from 'lucide-react'
import { exercises, type Exercise, type MicroChoice } from './bank'
import { completed, score, storageKey, readListening, type ListeningState, type Attempt } from './state'
import { useSpeechPlayer } from './speech'
import { playAnswerTap } from './answer-sound'
import './listening.css'
import { ListeningBanner } from './ListeningBanner'
import { WORD_PRACTICES, HOMEWORK_PRACTICES, wordQuestionCount, matchingCorrect, matchingComplete, matchingPairs } from './word-bank'
import { WordMatchingBoard } from './WordMatchingBoard'
import { WordScene, WordToy } from './WordScene'
import { PersonPortrait, OwnerPicture, DialogueBubbles } from './WordOwnershipScene'

function PossessiveIllustration({index}:{index:number}) {
  return <div className="word-quiz-scene word-context-scene" style={{height:150,display:'flex',alignItems:'center',justifyContent:'center',gap:12}}>
    {index===0 ? <div style={{width:116}}><OwnerPicture choice={{person:'Amy',object:'bag'}}/></div> : index===1 || index===2 ? <>
      <div style={{width:90}}><PersonPortrait person={index===1?'Amy':'Andy'}/></div>
      <div style={{width:100}}><WordToy object={index===1?'doll':'ball'}/></div>
    </> : index===3 ? <svg viewBox="0 0 180 120" style={{height:130,maxWidth:'100%'}} role="img" aria-label="一本新书"><ellipse cx="90" cy="105" rx="58" ry="7" fill="#d9e7e9"/><rect x="44" y="18" width="92" height="84" rx="9" fill="#669fc9"/><rect x="50" y="23" width="80" height="72" rx="6" fill="#91c5e5"/><rect x="58" y="36" width="64" height="28" rx="5" fill="#fff2cd"/><path d="M55 94 H130" stroke="#fff5df" strokeWidth="5" strokeLinecap="round"/></svg> :
    <svg viewBox="0 0 220 140" style={{height:138,maxWidth:'100%'}} role="img" aria-label={index===4?'长尾巴的小猫':'大耳朵的小狗'}>
      <ellipse cx="110" cy="128" rx="75" ry="8" fill="#d9e7e9"/>
      {index===4 ? <><path d="M128 107 Q192 115 184 62 Q180 45 166 53" fill="none" stroke="#d69a60" strokeWidth="13" strokeLinecap="round"/><ellipse cx="105" cy="100" rx="37" ry="26" fill="#e3ad76"/><path d="M64 53 L65 14 Q67 9 72 14 L91 37 M109 37 L132 14 Q137 10 137 17 L137 55" fill="#d69a60"/><path d="M71 37 L72 22 L84 38 M118 38 L131 22 L131 40" fill="#f2b9a5"/><ellipse cx="100" cy="61" rx="43" ry="34" fill="#e3ad76"/><path d="M65 67 L45 62 M65 75 L44 78 M135 67 L155 62 M135 75 L156 78" stroke="#aa7955" strokeWidth="2" strokeLinecap="round"/></> : <><ellipse cx="110" cy="101" rx="38" ry="27" fill="#d8a16b"/><ellipse cx="110" cy="62" rx="42" ry="37" fill="#e8bb87"/><ellipse cx="65" cy="63" rx="19" ry="40" transform="rotate(17 65 63)" fill="#a97650"/><ellipse cx="155" cy="63" rx="19" ry="40" transform="rotate(-17 155 63)" fill="#a97650"/></>}
      <g transform={index===4?'translate(-10 0)':''}><ellipse cx="110" cy="77" rx="20" ry="13" fill="#f9dbb3"/><circle cx="96" cy="58" r="4" fill="#593e32"/><circle cx="124" cy="58" r="4" fill="#593e32"/><circle cx="95" cy="57" r="1.2" fill="white"/><circle cx="123" cy="57" r="1.2" fill="white"/><ellipse cx="110" cy="72" rx="5" ry="4" fill="#795044"/><path d="M110 76 Q104 84 100 78 M110 76 Q116 84 120 78" fill="none" stroke="#795044" strokeWidth="2" strokeLinecap="round"/></g>
    </svg>}
  </div>
}

const WORD_QUESTION_ICON = 'data:image/webp;base64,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'
const WORD_POSITION_ICON = 'data:image/webp;base64,UklGRgIDAABXRUJQVlA4IPYCAABwFQCdASpgAGAAPtFep06oJSMiKBHNCQAaCWYAwcTMynFN0LQobgDzAecvpqplcjYVlc3JvGfZguvBYRbGLPernDlkhwDa+FCHJ+ZhB5gy/6FxphhkfJsS88RTZQ4NwersRa/bcmY1SOQMmC8WFhTPWG9OInvZv0tJZxtUT3gG/+R83Q7HC6CnyqrCqCANZSHYl/4ZZjr3fl1jvjZTy0OLd8YdsvM73kvP6v/uGdQk4HaCZeAA/voTijtFc8Tjzx+M4Qaw4JuPic0HLbXWTctkjLqLIY0NTy/nsGWY75vmsmrcCBzuiqFLl20vxfG7prEMS2XYZUiARkpVmGiFOxtjTvViSS9xmljvRtngsUFWTvHHLyIeVev5f/zV+KxTPdYwbJxl/jmfgIPaJx83jOAclJNj3s8E6UkoH8+uFfzv/2vj6B0Muma2/Fc8QZgYj7cZl39PbCm9HRx6RMHb5QyoDP4L2T+f2WNXIYNImbfmR8gX20IjJNVRWoev1AnizogPRWrJvzqkwgYts4clBNjkyBWCc13T8NKnLtwfGbF6KmogH0slfhPKGWDL9Z6QAYESv6j7UAnlXZe/dHS/r8hA5ibvwVMpiBYeKqB2JPxm/u8aLnhpjf7tRWm5YmOyY/hJPBfM7DK1DBYSulQiUWyT5kvf30d0QM9N4NYu9Uy11RTxJ3T2nW/HF5UyJJLYXp8342aSXvMYkpFU5PD5Fq5/Gzi2vydqGNRGsXGGosEd5C6wapkVIzMbUBEuTQ009z8f2YHaZnvmfl3EK+a0vpHRCr8pfBmbh9Ky4BelEtaN+zgsV2bH/ixApHL/Zb5kjzryW6NUOGePNGDU/HpBzaNKXLNeSGmctNo9I9DBuctbwWu92YA2OogxuxSFfXmztrztqziAfr//BggE9U/jw+8ih1oqfwz+7iZCyLKtD3Dy6eSu7B5FKMM94NYRcfWwI6bz0QsMwPUY8XMRF9Z9XJPN3AikgHFNGOGiLekmSoJJHsV9KfQAAA=='
const WORD_PEOPLE_ICON = 'data:image/webp;base64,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'
const RESULT_BANNER_SRC = '/assets/listening/result-english-treehouse.webp'
const showPreviewPassage = import.meta.env.VITE_SHOW_LISTENING_PASSAGE === true
const activeExercises = exercises
type Screen = { kind: 'list' } | { kind: 'practice'; exercise: Exercise } | { kind: 'result'; exercise: Exercise; attempt: Attempt }
type WordPracticeScreen = { kind: 'list' } | { kind: 'quiz'; id: string; index: number; answers: number[]; matches?: number[] } | { kind: 'done'; id: string; answers: number[]; matches?: number[] }
function exerciseBadge(e: Exercise) { return `Level ${e.level}` }
function scrollTop() {
  const container = document.querySelector('.phone-frame > .page-content')
  container?.querySelector('.listening-tab-retained:not([hidden]) :is(.homework-scroll-content,.word-question-scroll)')?.scrollTo({ top: 0 })
  container?.scrollTo({ top: 0 })
}
function scrollPracticeTo(target: HTMLElement | null) {
  const container = document.querySelector<HTMLElement>('.phone-frame > .page-content')
  const sticky = container?.querySelector<HTMLElement>('.listening-practice .listening-sticky-player')
  if (!container || !target || !sticky) return
  const top = container.scrollTop + target.getBoundingClientRect().top - container.getBoundingClientRect().top - container.clientTop - sticky.getBoundingClientRect().height - 8
  container.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
type SpeechPlayer = ReturnType<typeof useSpeechPlayer>
function AudioButton({ player, id, content, label, primary = false }: { player: SpeechPlayer; id: string; content: string; label: string; primary?: boolean }) {
  const status = player.active === id ? player.status : 'idle'
  const Icon = status === 'loading' ? LoaderCircle : status === 'playing' ? Pause : status === 'paused' || primary ? Play : Volume2
  return <button type="button" className={primary ? 'listening-play listening-audio-button' : 'listening-icon-button listening-audio-button'} data-audio-state={status} aria-busy={status==='loading'} aria-disabled={status==='loading'} aria-label={status==='loading' ? '正在加载音频' : status==='playing' ? '暂停'+label : status==='paused' ? '继续'+label : label} onClick={()=>player.play(id,content)}><Icon aria-hidden="true" /></button>
}
function AudioError({player,id}:{player:SpeechPlayer;id:string}) {
  return player.failedId===id && player.error ? <p role="alert" className="listening-error listening-audio-error">{player.error}</p> : null
}
function WordAudioControls({player,id,content,normalLabel='播放句子'}:{player:SpeechPlayer;id:string;content:string;normalLabel?:string}) {
  return <>
    <div className="word-listening-controls">
      {[{label:normalLabel,speed:1,suffix:''},{label:'慢速播放',speed:.65,suffix:'-slow'}].map(mode=>{
        const audioId=id+mode.suffix
        const status=player.active===audioId?player.status:'idle'
        const Icon=status==='loading'?LoaderCircle:status==='playing'?Pause:status==='paused'?Play:mode.speed===1?Volume2:Clock3
        return <button key={mode.suffix} type="button" className={`word-listening-mode ${mode.speed===1?'word-listening-normal':'word-listening-slow'}`} data-audio-state={status} aria-busy={status==='loading'} aria-label={status==='playing'?'暂停'+mode.label:status==='paused'?'继续'+mode.label:mode.label} onClick={()=>player.play(audioId,content,mode.speed)}><span className="word-listening-icon"><Icon aria-hidden="true"/></span><span>{mode.label}</span></button>
      })}
    </div>
    <AudioError player={player} id={id}/><AudioError player={player} id={id+'-slow'}/>
  </>
}
function label(choices: MicroChoice[], value: number | boolean | undefined) { return typeof value === 'number' ? choices[value]?.label ?? '未作答' : '未作答' }
function ListeningChoice({choice}:{choice:MicroChoice}) {
  return <span className="micro-choice-picture" aria-hidden="true">
    {choice.kind==='scene' ? <WordScene scene={choice.scene} compact/> : choice.kind==='toy' ? <WordToy object={choice.object}/> : choice.kind==='color' ? <span className="micro-color-chip" style={{backgroundColor:choice.color}}/> : <><PersonPortrait person={choice.person}/><span className="micro-person-name">{choice.person}</span></>}
  </span>
}
export default function ListeningPage({ accountId, day, onNotify, isVisible, onResultChange, onPracticeChange }: { accountId: string; day: string; onNotify: (s: string) => void; isVisible: boolean; onResultChange: (account: string | null) => void; onPracticeChange: (account: string | null) => void }) {
  const [learningTab, setLearningTab] = useState<'listening' | 'words' | 'homework'>('listening')
  const [wordPractice, setWordPractice] = useState<WordPracticeScreen>({ kind: 'list' })
  const wordSwipe = useRef<{x:number;y:number;axis?:'x'|'y'}|null>(null)
  const wordSwipeTrack = useRef<HTMLDivElement>(null)
  const wordSwipeAnimation = useRef<Animation|null>(null)
  const wordSwipeBusy = useRef(false)
  useEffect(()=>()=>{wordSwipeAnimation.current?.cancel()},[])
  const wordSuppressClick = useRef(false)
  const key = storageKey(accountId)
  const [state, setState] = useState<ListeningState>(() => readListening(key))
  const [screen,setScreen] = useState<Screen>({ kind: 'list' })
  const player = useSpeechPlayer()
  const resultOpen = screen.kind === 'result'
  const practiceOpen = screen.kind === 'practice'
  const stopAudio = player.stop
  const preloadAudio = player.preload
  const currentExercise = screen.kind === 'list' ? null : screen.exercise
  useEffect(() => {
    if(!isVisible || !currentExercise)return
    return preloadAudio(currentExercise.id,currentExercise.questions.map(q=>q.id))
  },[isVisible,currentExercise,preloadAudio])
  // Warm the short position-listening clips as soon as the word practice opens.
  // Depend on the practice ID rather than the answer/index to retain the cache.
  const wordAudioGroup = learningTab === 'words' && wordPractice.kind !== 'list' ? wordPractice.id : null
  useEffect(() => {
    if (!isVisible || !wordAudioGroup) return
    const practice = WORD_PRACTICES.find(item => item.id === wordAudioGroup)
    const ids = practice?.questions.flatMap((question, index) => question.audioKey ? [question.audioKey, question.audioKey+'-slow'] : question.listenOnly || (question.questionWord && !question.context) ? [`word-${wordAudioGroup}-q${index + 1}`, `word-${wordAudioGroup}-q${index + 1}-slow`] : []) ?? []
    return preloadAudio('word-'+wordAudioGroup, ids)
  }, [isVisible, wordAudioGroup, preloadAudio])
  const resultBannerPreload = useRef<HTMLImageElement | null>(null)
  // Warm the result artwork while the child is answering, not after submission.
  // Keep the image alive across practice/result transitions to reuse decoded pixels.
  useEffect(() => {
    if (!isVisible || !practiceOpen || resultBannerPreload.current) return
    const image = new Image()
    image.fetchPriority = 'low'
    resultBannerPreload.current = image
    image.onerror = () => {
      if (resultBannerPreload.current === image) resultBannerPreload.current = null
    }
    image.onload = () => { void image.decode?.().catch(() => undefined) }
    image.src = RESULT_BANNER_SRC
  }, [isVisible, practiceOpen])
  useEffect(() => {
    onResultChange(resultOpen ? accountId : null)
  }, [resultOpen, accountId, onResultChange])
  useEffect(() => {
    onPracticeChange(practiceOpen ? accountId : null)
  }, [practiceOpen, accountId, onPracticeChange])
  useEffect(() => {
    if (!isVisible) stopAudio()
  }, [isVisible, stopAudio])
  const [showPassage,setShowPassage] = useState(false)
  const [focusedQuestion,setFocusedQuestion] = useState(0)
  const copyPassage = async (passage: string) => {
    try {
      await navigator.clipboard.writeText(passage)
      onNotify('已复制听力原文')
    } catch {
      onNotify('无法自动复制，请长按原文手动复制')
    }
  }
  const save = (next: ListeningState) => { setState(next); try { localStorage.setItem(key, JSON.stringify(next)) } catch { onNotify('本机存储不足，本次学习记录可能无法保存') } }
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === key) setState(readListening(key)) }
    window.addEventListener('storage',sync); return () => window.removeEventListener('storage',sync)
  },[key])
  const open = (e:Exercise) => { setFocusedQuestion(0); setShowPassage(false); player.stop(); setScreen({kind:'practice',exercise:e}); scrollTop() }
  const back = () => {
    player.stop()
    // Explicitly leaving an unfinished practice discards only that exercise's draft.
    // Completed attempts and switching between bottom tabs are unaffected.
    if (screen.kind === 'practice' && state.drafts[screen.exercise.id]) {
      const drafts = { ...state.drafts }
      delete drafts[screen.exercise.id]
      save({ ...state, drafts })
    }
    setFocusedQuestion(0)
    setShowPassage(false)
    setScreen({kind:'list'})
    scrollTop()
  }
  const visible = activeExercises
  if (screen.kind === 'practice') {
    const e=screen.exercise, answers=state.drafts[e.id] || {}, count=e.questions.filter(q=>typeof answers[q.id]==='number').length
    const goToQuestion = (index: number) => {
      const question = e.questions[index]
      if (!question) return
      setFocusedQuestion(index)
      scrollPracticeTo(document.getElementById(question.id))
    }
    const choose = (id: string, value: number) => {
      const index = e.questions.findIndex(q => q.id === id)
      if (index < 0) return
      playAnswerTap()
      const nextAnswers = { ...answers, [id]: value }
      save({ ...state, drafts: { ...state.drafts, [e.id]: nextAnswers } })
      if (index < e.questions.length - 1) {
        goToQuestion(index + 1)
      } else {
        setFocusedQuestion(index)
        if (e.questions.every(q => typeof nextAnswers[q.id] === 'number')) {
          scrollPracticeTo(document.querySelector<HTMLElement>('.listening-practice > .listening-primary'))
        }
      }
    }
    const submit=()=>{
      if(count!==e.questions.length)return
      player.stop()
      const attempt:Attempt={id:typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2),exerciseId:e.id,exerciseVersion:e.version,answers:{...answers},completedAt:Date.now(),day,correctCount:score(e,answers)}
      const drafts={...state.drafts};delete drafts[e.id]
      save({...state,drafts,attempts:[...state.attempts,attempt]})
      setScreen({kind:'result',exercise:e,attempt});scrollTop()
    }
    return <section className="schedule-page listening-page listening-practice">
      <div className="listening-sticky-player">
        <div className="listening-practice-scene">
        <img className="listening-practice-scenery" src="/assets/listening/practice-treehouse.webp" width={1056} height={459} alt="" />
        <header className="listening-subhead"><button type="button" className="app-back-button" onClick={back} aria-label="返回练习列表"><ArrowLeft /></button><h1>听力练习</h1><span className="listening-practice-progress">{count} / {e.questions.length}</span></header>
        <div className="listening-practice-title" data-long-title={e.title.length > 16}><small>{exerciseBadge(e)}</small><h2 title={e.title}>{e.title}</h2></div>
        <div className="listening-player">
          <img className="listening-art listening-headphones" src="/assets/listening/headphones.webp" alt="" width={126} height={126}/><div className="listening-player-copy"><strong>听情境，选图片</strong>{player.active===e.id&&<small>{player.status==='loading'?'正在加载…':player.status==='paused'?'已暂停':'正在播放…'}</small>}</div>
          <AudioButton player={player} id={e.id} content={e.passage} label="播放情境" primary />
          <button type="button" className="listening-icon-button" aria-disabled={player.active===e.id&&player.status==='loading'} onClick={()=>player.replay(e.id,e.passage)} aria-label="重新播放情境"><RotateCcw /></button>
          <div className="listening-audio-options"><button type="button" aria-pressed={player.rate===0.65} onClick={()=>player.setRate(0.65)}>慢速</button><button type="button" aria-pressed={player.rate===1} onClick={()=>player.setRate(1)}>标准</button>
          </div>
        </div>
        </div>
        <AudioError player={player} id={e.id}/>
        <div className="listening-question-nav">{e.questions.map((q,i)=><button key={q.id} type="button" aria-label={'第'+(i+1)+'题'} className={[typeof answers[q.id]==='number'?'answered':'',focusedQuestion===i?'focused':''].filter(Boolean).join(' ')} aria-current={focusedQuestion===i?'step':undefined} onClick={()=>goToQuestion(i)}>{i+1}</button>)}{showPreviewPassage&&<button type="button" className="listening-passage-toggle" aria-expanded={showPassage} aria-controls="listening-preview-passage" onClick={()=>setShowPassage(v=>!v)}>{showPassage?'隐藏原文':'显示原文'}</button>}</div>
      </div>
      {/* Temporary preview-only aid for comparing external TTS voices. */}
      {showPreviewPassage&&showPassage&&<div className="listening-passage-preview" id="listening-preview-passage">
        <div className="listening-passage-actions"><button type="button" className="listening-secondary" onClick={()=>void copyPassage(e.passage)}>复制原文</button></div>
        <p lang="en">{e.passage}</p>
      </div>}
      <div className="listening-question-list">{e.questions.map((q,i)=><article key={q.id} id={q.id} className="listening-question">
        <header><span className="listening-question-badge">第 {i+1} 题</span><AudioButton player={player} id={q.id} content={q.statement} label={'朗读第'+(i+1)+'题'}/></header>
        <AudioError player={player} id={q.id}/>
        <div className="listening-question-body">
          <div className="listening-question-text"><p lang="en">{q.statement}</p><details className="micro-question-hint"><summary>题目提示</summary><small>{q.meaning}</small></details></div>
          <span className="listening-question-decoration" aria-hidden="true" />
        </div>
        <div className="listening-options micro-listening-options" style={{gridTemplateColumns:`repeat(${q.choices.length},minmax(0,1fr))`}}>{q.choices.map((choice,index)=><button type="button" key={index} aria-label={choice.label} aria-pressed={answers[q.id]===index} onClick={()=>choose(q.id,index)}><ListeningChoice choice={choice}/></button>)}</div>
      </article>)}</div>
      <button className="listening-primary" type="button" disabled={count!==e.questions.length} onClick={submit}>提交答案（{count}/{e.questions.length}）</button>
    </section>
  }
  if(screen.kind==='result') {
    const {exercise:e,attempt:a}=screen
    const next=activeExercises.find(x=>x.id!==e.id&&!completed(state,x))
    return <section className="schedule-page listening-page listening-result">
      <div className="listening-result-treehouse">
        <header className="listening-subhead listening-result-header"><button type="button" className="app-back-button" onClick={back} aria-label="返回练习列表"><ArrowLeft/></button><h1><span aria-hidden="true">✦</span>练习完成<span aria-hidden="true">✦</span></h1><span className="listening-result-exercise-badge" aria-label={`${exerciseBadge(e)} ${e.title}`}>{exerciseBadge(e)}</span></header>
        <div className="listening-result-hero">
          <img className="listening-result-scenery" src={RESULT_BANNER_SRC} alt="" width={1536} height={748} loading="eager" fetchPriority="high" />
          <div className="listening-result-score" aria-label={`得分 ${a.correctCount} / ${e.questions.length}，正确率 ${Math.round(a.correctCount/e.questions.length*100)}%`}>
            <strong>{a.correctCount} <span>/</span> {e.questions.length}</strong>
            <p>正确率 {Math.round(a.correctCount/e.questions.length*100)}%</p>
          </div>
        </div>
      </div>
      <div className="listening-result-content">
      <h2 className="listening-heading listening-review-heading"><BookOpen aria-hidden="true"/>答题回顾</h2>
      {e.questions.map((q,i)=><details key={q.id} className="listening-question listening-review-card" open={a.answers[q.id]!==q.answer?true:undefined}><summary><span className="listening-review-number">{i+1}</span><span className="listening-review-statement" lang="en">{q.statement}</span><span className={a.answers[q.id]===q.answer?'correct':'incorrect'} aria-label={a.answers[q.id]===q.answer?'答对':'答错'}>{a.answers[q.id]===q.answer?<Check/>:<X/>}</span><ChevronDown className="listening-review-chevron" aria-hidden="true"/></summary><p className="listening-explanation">你的答案：{label(q.choices,a.answers[q.id])}<br/>正确答案：{label(q.choices,q.answer)}</p><p className="listening-evidence"><AudioButton player={player} id={q.id+'-evidence'} content={q.evidence} label="朗读原文依据"/>{q.evidence}</p><AudioError player={player} id={q.id+'-evidence'}/><p className="listening-explanation">{q.explanation}</p></details>)}
      <article className="listening-question listening-result-passage"><header><h2><Headphones aria-hidden="true"/>听力原文</h2><AudioButton player={player} id={e.id} content={e.passage} label="朗读原文"/></header><AudioError player={player} id={e.id}/><p lang="en">{e.passage}</p><div className="listening-result-translation"><h2>中文翻译</h2><p className="listening-explanation">{e.translation}</p></div></article>
      <div className="listening-result-actions"><button type="button" className="listening-secondary" onClick={()=>open(e)}>重新练习</button><button type="button" className="listening-primary" onClick={()=>next?open(next):back()}>{next?'下一篇练习':'返回列表'}</button></div>
      </div>
    </section>
  }
  const visiblePractices = learningTab === 'homework' ? HOMEWORK_PRACTICES : WORD_PRACTICES
  const activeWord = wordPractice.kind === 'list' ? null : visiblePractices.find(item => item.id === wordPractice.id) || null
  const wordTotal = activeWord ? wordQuestionCount(activeWord) : 0
  const wordMatching = activeWord?.matching
  const wordScore = wordPractice.kind === 'done' && activeWord ? wordPractice.answers.reduce((sum, answer, index) => sum + (answer === activeWord.questions[index]?.answer ? 1 : 0), 0) + (wordMatching && matchingCorrect(wordMatching, wordPractice.matches) ? 1 : 0) : 0
  const wordDetailOpen = learningTab !== 'listening' && wordPractice.kind !== 'list' && Boolean(activeWord)
  const wordAnswered = (index: number) => {
    if (wordPractice.kind !== 'quiz' || !activeWord) return false
    if (index < activeWord.questions.length) return wordPractice.answers[index] !== undefined
    return !!wordMatching && matchingComplete(wordMatching,wordPractice.matches)
  }
  const allWordAnswered = wordTotal > 0 && Array.from({length:wordTotal}, (_, i) => wordAnswered(i)).every(Boolean)
  const goWord = (index: number, animated = true) => {
    if (wordPractice.kind !== 'quiz' || wordSwipeBusy.current || index < 0 || index >= wordTotal || index === wordPractice.index) return
    player.stop()
    const track = wordSwipeTrack.current
    wordSwipeAnimation.current?.cancel()
    const fromIndex = wordPractice.index
    const practiceId = wordPractice.id
    const changeQuestion = () => setWordPractice(current =>
      current.kind === 'quiz' && current.id === practiceId && current.index === fromIndex ? {...current,index} : current)
    if (animated && Math.abs(index-fromIndex)===1 && track && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof track.animate==='function') {
      const direction = index > fromIndex ? 1 : -1
      wordSwipeBusy.current = true
      const animation = track.animate(
        [{transform:track.style.transform || 'translateX(0)'},{transform:`translateX(${-direction*100}%)`}],
        {duration:220,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'}
      )
      wordSwipeAnimation.current = animation
      animation.onfinish = () => {
        // The neighbouring slide is already rendered. Commit the new active
        // slide and recenter in the same browser frame, with no blank/fade frame.
        if (track.isConnected) { flushSync(changeQuestion); scrollTop() }
        track.style.transform = ''
        wordSwipeAnimation.current = null
        animation.cancel()
        wordSwipeBusy.current = false
      }
      animation.oncancel = () => {
        if (wordSwipeAnimation.current === animation) {
          wordSwipeAnimation.current = null
          wordSwipeBusy.current = false
        }
      }
      return
    }
    if (track) track.style.transform = ''
    changeQuestion()
    scrollTop()
  }
  const resetWordSwipe = () => {
    const track = wordSwipeTrack.current
    if (!track || !track.style.transform) return
    const from = track.style.transform
    track.style.transform = ''
    if (typeof track.animate==='function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      wordSwipeAnimation.current?.cancel()
      wordSwipeAnimation.current = track.animate([{transform:from},{transform:'translateX(0)'}],{duration:180,easing:'ease-out'})
    }
  }
  const submitWords = () => {
    if (wordPractice.kind !== 'quiz' || !activeWord || !allWordAnswered || wordSwipeBusy.current) return
    player.stop()
    setWordPractice({kind:'done',id:activeWord.id,answers:wordPractice.answers,matches:wordPractice.matches})
    scrollTop()
  }
  const renderWordQuestion = (questionIndex: number) => {
    if (wordPractice.kind !== 'quiz' || !activeWord) return null
    const wordQuestion = activeWord.questions[questionIndex]
    const isMatchingQuestion = Boolean(wordMatching) && questionIndex === activeWord.questions.length
    return isMatchingQuestion && wordMatching ? <>
          <div className="word-practice-heading"><h2>{wordMatching.colouring?'读单词涂颜色':wordMatching.worksheet?'教材原图连线':'位置词连线'}</h2><p>{wordMatching.colouring?'选择喜欢的颜色，按照 can → Here’s → my 找到爱心之路':wordMatching.worksheet?'读卡片上的句子，与对应的小动物连线':'把单词和对应的图片连起来'}</p></div>
          <article className="word-quiz-card word-match-card">
            <WordMatchingBoard question={wordMatching} matches={wordPractice.matches ?? []} onChange={matches=>setWordPractice(current=>current.kind==='quiz' && current.index===questionIndex ? {...current,matches} : current)}/>
          </article>
        </> : wordQuestion ? <>
          <div className="word-practice-heading"><h2>{wordQuestion.questionWord ? (wordQuestion.context ? '根据回答选择疑问词' : '听懂疑问词') : wordQuestion.listenOnly ? '听句子选图片' : wordQuestion.ownerChoices ? '物品找主人' : wordQuestion.dialogue ? '情景对话填空' : activeWord.group+'辨析'}</h2><p>{wordQuestion.questionWord ? (wordQuestion.context ? '读问句和回答，选择合适的单词' : '听一听，选出正确的意思') : wordQuestion.listenOnly ? '听英语，选择正确的图片' : wordQuestion.ownerChoices ? '读句子，点选正确的物品' : wordQuestion.dialogue ? '看看是谁在说话，选择合适的单词' : wordQuestion.imageChoices ? (wordQuestion.audioKey ? '读或听句子，选择正确的图片' : '读句子，选择正确的图片') : wordQuestion.scene ? '看图片，选择合适的单词' : '读句子，选择合适的单词'}</p></div>
          {activeWord.id==='ownership' && questionIndex<6 ? <PossessiveIllustration index={questionIndex}/> : wordQuestion.contextArt ? <div className="word-quiz-scene word-context-scene" data-art-kind={wordQuestion.contextArt.kind}>
            {wordQuestion.contextArt.kind==='scene' ? <WordScene scene={wordQuestion.contextArt.scene}/> : wordQuestion.contextArt.kind==='person' ? <PersonPortrait person={wordQuestion.contextArt.person}/> : <WordToy object={wordQuestion.contextArt.object}/>}
          </div> : wordQuestion.scene && <div className="word-quiz-scene"><WordScene scene={wordQuestion.scene}/></div>}
          <article className="word-quiz-card">
            {wordQuestion.listenOnly ? <WordAudioControls player={player} id={`word-${activeWord.id}-q${questionIndex+1}`} content={wordQuestion.prompt}/> : wordQuestion.questionWord ? <>
              <div className="question-word-prompt"><h3 lang="en">{wordQuestion.prompt}</h3></div>
              {!wordQuestion.context && <WordAudioControls player={player} id={`word-${activeWord.id}-q${questionIndex+1}`} content={wordQuestion.prompt} normalLabel={wordQuestion.prompt.trim().includes(' ') ? '播放句子' : '播放单词'}/>}
            </> : wordQuestion.dialogue ? <DialogueBubbles turns={wordQuestion.dialogue}/> : wordQuestion.speaker ? <div className="word-owner-speaker"><PersonPortrait person={wordQuestion.speaker}/><div><small>{wordQuestion.speaker} 正在说</small><h3 lang="en">{wordQuestion.prompt}</h3></div></div> : <h3 lang="en">{wordQuestion.prompt}</h3>}
            {wordQuestion.audioKey && <WordAudioControls player={player} id={wordQuestion.audioKey} content={wordQuestion.prompt}/>}
            <div className={`word-quiz-options${wordQuestion.ownerChoices ? ' word-owner-options' : wordQuestion.choices.length===4 ? ' word-quiz-options-four' : ''}`} style={wordQuestion.questionWord && !wordQuestion.context && wordQuestion.choices.some(choice=>choice.length>4) ? {gridTemplateColumns:'1fr'} : wordQuestion.listenOnly ? {display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:8} : wordQuestion.imageChoices ? {display:'grid',gridTemplateColumns:'1fr',gap:8} : undefined}>
              {wordQuestion.choices.map((choice,index)=><button key={choice} type="button" lang="en" aria-label={wordQuestion.ownerChoices ? choice+' 的物品' : wordQuestion.imageChoices ? `图片 ${choice}` : undefined} style={wordQuestion.listenOnly ? {display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2,padding:"4px 2px",minWidth:0,minHeight:84} : wordQuestion.imageChoices ? {display:"flex",alignItems:"center",justifyContent:"flex-start",gap:8,padding:"4px 12px",minHeight:96} : undefined} aria-pressed={wordPractice.answers[questionIndex] === index} onClick={() => { playAnswerTap(); setWordPractice(current => { if (current.kind !== 'quiz' || current.index !== questionIndex) return current; const answers = [...current.answers]; answers[questionIndex] = index; return { ...current, answers } }) }}>{wordQuestion.ownerChoices ? <OwnerPicture choice={wordQuestion.ownerChoices[index]}/> : wordQuestion.imageChoices ? <>{!wordQuestion.listenOnly && <span>{choice}</span>}<span aria-hidden="true" style={wordQuestion.listenOnly ? {width:"100%",minWidth:0,display:"flex",justifyContent:"center",overflow:"hidden"} : {flex:1,minWidth:0,display:"flex",justifyContent:"center",height:96,overflow:"hidden"}}><WordScene scene={wordQuestion.imageChoices[index]} compact={wordQuestion.listenOnly}/></span>{wordQuestion.listenOnly && <span>{choice}</span>}</> : choice}</button>)}
            </div>
          </article>
        </> : null
  }
  return <section className={`schedule-page listening-page${wordDetailOpen ? ' word-detail-page' : ''}${learningTab==='homework'&&wordDetailOpen?' homework-detail-page':''}${learningTab==='words'&&wordPractice.kind==='quiz'&&wordDetailOpen?' word-quiz-detail-page':''}`}>
    {!wordDetailOpen && <ListeningBanner />}
    <div className="listening-content">
      {!wordDetailOpen && <div className="english-learning-switch" role="group" aria-label="英语学习内容">
        <button type="button" aria-pressed={learningTab === 'listening'} onClick={() => { player.stop(); setLearningTab('listening'); setWordPractice({ kind: 'list' }) }}><Headphones aria-hidden="true"/>听力</button>
        <button type="button" aria-pressed={learningTab === 'words'} onClick={() => {player.stop();setWordPractice({kind:'list'});setLearningTab('words')}}><BookOpen aria-hidden="true"/>单词</button>
        <button type="button" aria-pressed={learningTab === 'homework'} onClick={() => {player.stop();setWordPractice({kind:'list'});setLearningTab('homework')}}><ClipboardList aria-hidden="true"/>作业</button>
      </div>}
      {learningTab !== 'listening' && wordPractice.kind !== 'list' && activeWord ? <section className="word-practice-panel">
        <header className="listening-subhead word-practice-subhead"><button type="button" className="app-back-button" onClick={() => { wordSwipeAnimation.current?.cancel(); wordSwipeBusy.current=false; player.stop(); setWordPractice({ kind: 'list' }); scrollTop() }} aria-label={learningTab==='homework'?'返回作业列表':'返回单词列表'}><ArrowLeft aria-hidden="true" /></button><h1>{learningTab==='homework'?'作业练习':'单词练习'}</h1><span className="listening-practice-progress" style={wordPractice.kind==='quiz'?{visibility:'hidden'}:undefined}>{wordPractice.kind === 'done' ? wordScore + ' / ' + wordTotal : ''}</span></header>
        <div className={learningTab==='homework'?'homework-scroll-content':'word-practice-body'}>
        {wordPractice.kind === 'quiz' && (learningTab!=='homework'||wordTotal>1) && <div className="word-progress-panel">
          <div className="word-progress-caption">
            <span>已完成 {Array.from({length:wordTotal}, (_, i) => wordAnswered(i)).filter(Boolean).length} / {wordTotal} 题</span>
            <div className="word-progress-actions" role="group" aria-label="题目切换">
              <button type="button" className="word-progress-arrow" disabled={wordPractice.index===0} aria-label="上一题" onClick={()=>goWord(wordPractice.index-1)}><ChevronLeft aria-hidden="true"/></button>
              <span className="word-current-count" aria-live="polite" aria-label={`当前第 ${wordPractice.index+1} 题，共 ${wordTotal} 题`}>{wordPractice.index+1} / {wordTotal}</span>
              <button type="button" className="word-progress-arrow" disabled={wordPractice.index===wordTotal-1} aria-label="下一题" onClick={()=>goWord(wordPractice.index+1)}><ChevronRight aria-hidden="true"/></button>
            </div>
          </div>
          <div className="word-capsule-grid" role="group" aria-label="选择题目">
            <span className="word-capsule-star" aria-hidden="true" style={{
              left:`calc(${(wordPractice.index % 7 + .5) / 7 * 100}% + ${(wordPractice.index % 7 - 3) / 7 * 6}px)`,
              top:`calc(${Math.floor(wordPractice.index / 7)} * (var(--word-capsule-height) + var(--word-capsule-row-gap)))`
            }}><Star fill="currentColor" strokeWidth={1.5}/></span>
            {Array.from({length:wordTotal}, (_, i) => {
              const answered = wordAnswered(i)
              const current = wordPractice.index === i
              return <button key={i} type="button" className={['word-capsule-step',answered?'answered':'',current?'current':''].filter(Boolean).join(' ')} aria-current={current?'step':undefined} aria-label={`第 ${i+1} 题，${answered?'已完成':'未完成'}`} title={`第 ${i+1} 题`} onClick={()=>goWord(i)}>
                {(answered || !current) && <Star className="word-capsule-state-star" aria-hidden="true" fill="currentColor" strokeWidth={1.5}/>}
              </button>
            })}
          </div>
        </div>}
        <div className={learningTab==='words'&&wordPractice.kind==='quiz'?'word-question-scroll':'word-question-body'}>
        <div className={wordPractice.kind==='quiz'?'word-swipe-area':undefined}
          onTouchStart={event=>{
            wordSuppressClick.current=false
            if(learningTab==='homework'||wordPractice.kind!=='quiz'||wordSwipeBusy.current||event.touches.length!==1||(event.target as Element).closest('.word-match-board')) {wordSwipe.current=null;return}
            wordSwipeAnimation.current?.cancel()
            const t=event.touches[0];wordSwipe.current={x:t.clientX,y:t.clientY}
          }}
          onTouchMove={event=>{
            const start=wordSwipe.current,track=wordSwipeTrack.current
            if(!start||!track||wordPractice.kind!=='quiz'||event.touches.length!==1)return
            const t=event.touches[0],dx=t.clientX-start.x,dy=t.clientY-start.y
            if(!start.axis&&Math.max(Math.abs(dx),Math.abs(dy))>10) {
              if(Math.abs(dx)>Math.abs(dy)*1.8)start.axis='x'
              else if(Math.abs(dy)>Math.abs(dx))start.axis='y'
            }
            if(start.axis!=='x')return
            const edge=(dx>0&&wordPractice.index===0)||(dx<0&&wordPractice.index===wordTotal-1)
            const width=track.clientWidth
            const distance=edge?dx*.2:dx
            track.style.transform=`translateX(${Math.max(-width,Math.min(width,distance))}px)`
          }}
          onTouchCancel={()=>{wordSwipe.current=null;resetWordSwipe()}}
          onTouchEnd={event=>{
            const start=wordSwipe.current;wordSwipe.current=null
            if(!start||wordPractice.kind!=='quiz'||!event.changedTouches.length)return
            const t=event.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y
            const next=wordPractice.index+(dx<0?1:-1)
            if(start.axis==='x')wordSuppressClick.current=true
            if(start.axis==='x'&&Math.abs(dx)>=60&&Math.abs(dx)>Math.abs(dy)*1.8&&next>=0&&next<wordTotal){goWord(next,true);return}
            resetWordSwipe()
          }}
          onClickCapture={event=>{if(wordSwipeBusy.current||wordSuppressClick.current){wordSuppressClick.current=false;event.preventDefault();event.stopPropagation()}}}>
          <div ref={wordSwipeTrack} className={wordPractice.kind==='quiz'?'word-swipe-track':undefined}>
        {wordPractice.kind === 'quiz' ? (
          (learningTab==='homework'?[wordPractice.index]:[wordPractice.index-1,wordPractice.index,wordPractice.index+1])
            .filter(index=>index>=0 && index<wordTotal)
            .map(index=><div key={index} className="word-swipe-slide" data-slot={index===wordPractice.index?'current':index<wordPractice.index?'previous':'next'} inert={index!==wordPractice.index} aria-hidden={index!==wordPractice.index?true:undefined}>
              {renderWordQuestion(index)}
            </div>)
        ) : wordPractice.kind==='done' ? <>
          <article className="word-practice-result">
            <div className="word-result-scene">
              <div className="word-result-mascot"><span aria-hidden="true">✦</span><img className="word-result-art" src="/assets/star-jars/star-token.webp" alt="" width={192} height={192}/><span aria-hidden="true">✧</span></div>
              <div className="word-result-score" aria-label={`得分 ${wordScore} / ${wordTotal}，正确率 ${Math.round(wordScore / wordTotal * 100)}%`}>
                <strong>{wordScore} <span>/</span> {wordTotal}</strong>
                <span className="word-result-accuracy">正确率 {Math.round(wordScore / wordTotal * 100)}%</span>
              </div>
            </div>
            <div className="word-result-celebration">
              <h2><span aria-hidden="true">✦</span>{wordScore === wordTotal ? '全答对啦，真棒！' : '练习完成啦！'}<span aria-hidden="true">✦</span></h2>
              <p>{wordScore === wordTotal ? '小星星为你鼓掌，继续闪闪发光吧！' : '每一次练习都是进步，再试一次吧！'}</p>
              <button type="button" className="listening-primary word-result-retry" onClick={() => {player.stop();setWordPractice({ kind: 'quiz', id: activeWord.id, index: 0, answers: [] });scrollTop()}}><RotateCcw aria-hidden="true"/>再练一次</button>
            </div>
          </article>
          <h2 className="word-review-heading">答题回顾</h2>
          {activeWord.questions.map((q,i)=>{
            const correct=wordPractice.answers[i]===q.answer
            return <article className="word-quiz-card word-review-card" key={i}>
              <h3 lang="en"><span className={correct?'word-review-correct':'word-review-wrong'}>{correct?'✓':'✕'} {i+1}.</span> {q.dialogue ? '情景对话填空' : q.prompt.replace('___',q.choices[q.answer])}</h3>
              {q.dialogue && <DialogueBubbles turns={q.dialogue.map(t=>({...t,text:t.text.replace('___',q.choices[q.answer])}))}/>}
              {q.listenOnly && <div style={{display:'flex',alignItems:'center',gap:8}}><AudioButton player={player} id={`word-position-q${i+1}`} content={q.prompt} label="重听句子"/><AudioError player={player} id={`word-position-q${i+1}`}/></div>}
              {q.audioKey && <div className="question-word-review-audio"><AudioButton player={player} id={q.audioKey} content={q.prompt} label="重听句子"/><AudioError player={player} id={q.audioKey}/></div>}{q.questionWord && !q.context && <div className="question-word-review-audio"><AudioButton player={player} id={`word-${activeWord.id}-q${i+1}`} content={q.prompt} label="重听题目"/><AudioError player={player} id={`word-${activeWord.id}-q${i+1}`}/></div>}{q.speaker && <p>{q.speaker} 正在说这句话。</p>}
              {q.ownerChoices && <div className="word-owner-review">
                {!correct && q.ownerChoices[wordPractice.answers[i]] && <div><small>你的选择</small><OwnerPicture choice={q.ownerChoices[wordPractice.answers[i]]}/></div>}
                <div><small>正确图片</small><OwnerPicture choice={q.ownerChoices[q.answer]}/></div>
              </div>}
              <p>你的答案：{q.imageChoices?.[wordPractice.answers[i]]?.label ?? q.choices[wordPractice.answers[i]] ?? '未作答'} · 正确答案：{q.imageChoices?.[q.answer]?.label ?? q.choices[q.answer]}</p>
              {q.imageChoices && <div style={{display:'grid',gridTemplateColumns:correct?'1fr':'repeat(2,minmax(0,1fr))',gap:8}}>
                {!correct && q.imageChoices[wordPractice.answers[i]] && <div><small>你的选择</small><WordScene scene={q.imageChoices[wordPractice.answers[i]]}/></div>}
                <div><small>正确图片</small><WordScene scene={q.imageChoices[q.answer]}/></div>
              </div>}
              <p className="word-quiz-feedback">{q.explanation}</p>
            </article>
          })}
          {wordMatching && <article className="word-quiz-card word-review-card word-match-card">
            <h3><span className={matchingCorrect(wordMatching,wordPractice.matches)?'word-review-correct':'word-review-wrong'}>{matchingCorrect(wordMatching,wordPractice.matches)?'✓':'✕'} {wordTotal}.</span> {wordMatching.colouring?'读单词涂颜色':wordMatching.worksheet?'教材原图连线':'位置词连线'}</h3>
            <WordMatchingBoard question={wordMatching} matches={wordPractice.matches ?? []} review/>
            <p className="word-quiz-feedback">{wordMatching.colouring?(matchingCorrect(wordMatching,wordPractice.matches)?'成功找到爱心之路！':'从左上角 can 出发，按照 can → Here’s → my 循环选择相邻爱心，到达右下角。'):'正确配对：'+matchingPairs(wordMatching)}</p>
          </article>}
        </> : null}
          </div>
        </div>
        {wordPractice.kind==='quiz' && <div className="word-swipe-footer" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:10,marginTop:12}}>
          {(learningTab!=='homework'||wordTotal>1)&&<><button type="button" className="word-quiz-prev" style={{fontWeight:400}} disabled={wordPractice.index===0} onClick={()=>{goWord(wordPractice.index-1);scrollTop()}}>上一题</button>
          <button type="button" className="word-quiz-prev word-nav-next" style={{fontWeight:400}} disabled={wordPractice.index===wordTotal-1} onClick={()=>{goWord(wordPractice.index+1);scrollTop()}}>下一题</button></>}
          {(wordPractice.index===wordTotal-1||allWordAnswered) && <button type="button" className="listening-primary word-swipe-submit" disabled={!allWordAnswered} onClick={submitWords}>提交答案</button>}
        </div>}
        </div>
        </div>
      </section> : learningTab !== 'listening' ? <div className="word-practice-list">
        {visiblePractices.map(item => <button key={item.id} type="button" className="word-practice-list-item" onClick={() => {setWordPractice({ kind: 'quiz', id: item.id, index: 0, answers: [] });scrollTop()}}><span className="word-list-symbol" aria-hidden="true"><img src={item.id === 'animals-unit6' ? '/assets/listening/homework-match.webp' : item.id === 'day8-colour' ? '/assets/listening/homework-colour.webp' : item.id === 'question-words' ? WORD_QUESTION_ICON : item.group === '位置词' ? WORD_POSITION_ICON : WORD_PEOPLE_ICON} alt="" width={44} height={44} style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }} /></span><span className="word-list-copy"><strong lang="en">{item.word}</strong><small>{item.group} · {item.meaning}</small></span><span className="word-list-count">{wordQuestionCount(item)}题</span><span className="word-list-arrow" aria-hidden="true">›</span></button>)}
      </div> : <div className="listening-list">
        {visible.map((e,index)=>{
          const draft=state.drafts[e.id]||{}
          const inProgress=e.questions.some(q=>typeof draft[q.id]==='number')
          const done=completed(state,e)
          const status=inProgress?'进行中':done?'已完成':'未练习'
          return <button key={e.id} type="button" className="listening-card" onClick={()=>open(e)} aria-label={e.title+'，'+status}>
            <span className="listening-unit">{exerciseBadge(e)}</span><span className="listening-art listening-list-headphones" aria-hidden="true" style={{backgroundPosition:`${(index % 3) * 50}% ${Math.floor((index % 6) / 3) * 100}%`}} />
            <span className="listening-card-copy"><strong>{e.title}</strong><small><Clock3/>{e.questions.length}道图片选择题 · 约{e.minutes}分钟</small></span>
          </button>
        })}
      </div>}
    </div>
  </section>
}
