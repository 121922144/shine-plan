'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, Check, ChevronDown, Clock3, Headphones, LoaderCircle, Pause, Play, RotateCcw, Volume2, X } from 'lucide-react'
import { exercises, type Exercise } from './bank'
import { completed, score, storageKey, readListening, type ListeningState, type Attempt, type Answers } from './state'
import { useSpeechPlayer } from './speech'
import './listening.css'
import { ListeningBanner } from './ListeningBanner'

const RESULT_BANNER_SRC = '/assets/listening/result-english-treehouse.webp'
const showPreviewPassage = import.meta.env.VITE_SHOW_LISTENING_PASSAGE === true
const activeExercises = exercises.filter(e => e.id === 'u5-amy-01' || /^all-pilot-0[1-6]$/.test(e.id))
type Screen = { kind: 'list' } | { kind: 'practice'; exercise: Exercise } | { kind: 'result'; exercise: Exercise; attempt: Attempt }
type WordQuestion = { prompt: string; scene: string; sceneLabel: string; choices: string[]; answer: number; explanation: string }
type WordPractice = { id: string; word: string; meaning: string; group: string; questions: WordQuestion[] }
type WordPracticeScreen = { kind: 'list' } | { kind: 'quiz'; id: string; index: number; answers: number[] } | { kind: 'done'; id: string; answers: number[] }
const WORD_PRACTICES: WordPractice[] = [
  { id:'in', word:'in', meaning:'在……里面', group:'位置词', questions:[
    { prompt:'The teddy bear is ___ the box.', scene:'🧸 📦', sceneLabel:'小熊在盒子里面', choices:['in','under','on'], answer:0, explanation:'小熊在盒子里面，用 in。' },
    { prompt:'The ball is ___ the bag.', scene:'⚽ 🎒', sceneLabel:'球在书包里面', choices:['on','in','under'], answer:1, explanation:'球在书包里面，用 in。' },
    { prompt:'Look at the cat. It is ___ the basket.', scene:'🐱 🧺', sceneLabel:'小猫在篮子里面', choices:['under','on','in'], answer:2, explanation:'小猫在篮子里面，用 in。' },
  ]},
  { id:'under', word:'under', meaning:'在……下面', group:'位置词', questions:[
    { prompt:'The cat is ___ the table.', scene:'🐱　🪑', sceneLabel:'小猫在桌子下面', choices:['on','under','in'], answer:1, explanation:'小猫在桌子下面，用 under。' },
    { prompt:'The shoes are ___ the bed.', scene:'👟　🛏️', sceneLabel:'鞋子在床下面', choices:['under','in','on'], answer:0, explanation:'鞋子在床下面，用 under。' },
    { prompt:'The ball is ___ the chair.', scene:'⚽　🪑', sceneLabel:'球在椅子下面', choices:['in','on','under'], answer:2, explanation:'球在椅子下面，用 under。' },
  ]},
  { id:'on', word:'on', meaning:'在……上面', group:'位置词', questions:[
    { prompt:'The apple is ___ the book.', scene:'🍎 📘', sceneLabel:'苹果在书本上面', choices:['on','in','under'], answer:0, explanation:'苹果放在书本上面，用 on。' },
    { prompt:'The doll is ___ the chair.', scene:'🧸 🪑', sceneLabel:'玩偶坐在椅子上面', choices:['under','on','in'], answer:1, explanation:'玩偶在椅子上面，用 on。' },
    { prompt:'The cup is ___ the table.', scene:'☕ 🪵', sceneLabel:'杯子在桌面上', choices:['in','under','on'], answer:2, explanation:'杯子在桌面上，用 on。' },
  ]},
  { id:'my', word:'my', meaning:'我的', group:'物主词', questions:[
    { prompt:'I am Amy. This is ___ bag.', scene:'👧🏻　🎒', sceneLabel:'Amy拿着自己的书包', choices:['your','my','his'], answer:1, explanation:'说自己的东西用 my：my bag。' },
    { prompt:'I have a pencil. It is ___ pencil.', scene:'✏️ 🙋', sceneLabel:'我有一支铅笔', choices:['my','her','your'], answer:0, explanation:'“我的铅笔”是 my pencil。' },
    { prompt:'This is ___ book. I like it.', scene:'📗 🙋', sceneLabel:'这是我的书', choices:['his','my','her'], answer:1, explanation:'说话人说自己的书，用 my。' },
  ]},
  { id:'your', word:'your', meaning:'你的；你们的', group:'物主词', questions:[
    { prompt:'You are Ben. Is this ___ ruler?', scene:'🧒🏻　📏', sceneLabel:'问Ben这是不是他的尺子', choices:['my','your','her'], answer:1, explanation:'对着“你”说，用 your：your ruler。' },
    { prompt:'Here is a new bag for you. It is ___ bag.', scene:'🎒 👉', sceneLabel:'把新书包递给你', choices:['your','his','my'], answer:0, explanation:'书包是给“你”的，用 your。' },
    { prompt:'What is ___ name?', scene:'🙂 ❔', sceneLabel:'询问对方的名字', choices:['her','your','my'], answer:1, explanation:'问“你的名字”说 your name。' },
  ]},
  { id:'her', word:'her', meaning:'她的', group:'物主词', questions:[
    { prompt:'Amy has a doll. It is ___ doll.', scene:'👧🏻　🧸', sceneLabel:'Amy有一个玩偶', choices:['his','her','my'], answer:1, explanation:'Amy是女孩，“她的玩偶”是 her doll。' },
    { prompt:'This is Lily. ___ bag is pink.', scene:'👧🏻　🩷🎒', sceneLabel:'Lily和她的粉色书包', choices:['Her','His','Your'], answer:0, explanation:'Lily是女孩，“她的书包”是 her bag。' },
    { prompt:'Anna likes ___ new book.', scene:'👧🏻　📘', sceneLabel:'Anna喜欢她的新书', choices:['my','her','his'], answer:1, explanation:'Anna的书，用 her 表示“她的”。' },
  ]},
  { id:'his', word:'his', meaning:'他的', group:'物主词', questions:[
    { prompt:'Ben has a ball. It is ___ ball.', scene:'🧒🏻　⚽', sceneLabel:'Ben有一个球', choices:['her','his','your'], answer:1, explanation:'Ben是男孩，“他的球”是 his ball。' },
    { prompt:'This is Tom. ___ toy is a car.', scene:'🧒🏻　🚗', sceneLabel:'Tom和他的玩具车', choices:['His','Her','My'], answer:0, explanation:'Tom是男孩，“他的玩具”是 his toy。' },
    { prompt:'Jack likes ___ new bag.', scene:'🧒🏻　🎒', sceneLabel:'Jack喜欢他的新书包', choices:['his','your','her'], answer:0, explanation:'Jack的书包，用 his 表示“他的”。' },
  ]},
]
function exerciseBadge(e: Exercise) { return `No.${activeExercises.findIndex(item=>item.id===e.id)+1}` }
function scrollTop() { document.querySelector('.phone-frame > .page-content')?.scrollTo({ top: 0 }) }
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
function label(value: boolean | undefined) { return value === true ? 'True · 正确' : value === false ? 'False · 错误' : '未作答' }
export default function ListeningPage({ accountId, day, onNotify, isVisible, onResultChange, onPracticeChange }: { accountId: string; day: string; onNotify: (s: string) => void; isVisible: boolean; onResultChange: (account: string | null) => void; onPracticeChange: (account: string | null) => void }) {
  const [learningTab, setLearningTab] = useState<'listening' | 'words'>('listening')
  const [wordPractice, setWordPractice] = useState<WordPracticeScreen>({ kind: 'list' })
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
    const e=screen.exercise, answers=state.drafts[e.id] || {}, count=e.questions.filter(q=>typeof answers[q.id]==='boolean').length
    const goToQuestion = (index: number) => {
      const question = e.questions[index]
      if (!question) return
      setFocusedQuestion(index)
      scrollPracticeTo(document.getElementById(question.id))
    }
    const choose = (id: string, value: boolean) => {
      const index = e.questions.findIndex(q => q.id === id)
      if (index < 0) return
      const nextAnswers = { ...answers, [id]: value }
      save({ ...state, drafts: { ...state.drafts, [e.id]: nextAnswers } })
      if (index < e.questions.length - 1) {
        goToQuestion(index + 1)
      } else {
        setFocusedQuestion(index)
        if (e.questions.every(q => typeof nextAnswers[q.id] === 'boolean')) {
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
          <img className="listening-art listening-headphones" src="/assets/listening/headphones.webp" alt="" width={126} height={126}/><div className="listening-player-copy"><strong>听短文，判断对错</strong>{player.active===e.id&&<small>{player.status==='loading'?'正在加载…':player.status==='paused'?'已暂停':'正在播放…'}</small>}</div>
          <AudioButton player={player} id={e.id} content={e.passage} label="播放短文" primary />
          <button type="button" className="listening-icon-button" aria-disabled={player.active===e.id&&player.status==='loading'} onClick={()=>player.replay(e.id,e.passage)} aria-label="重新播放短文"><RotateCcw /></button>
          <div className="listening-audio-options"><button type="button" aria-pressed={player.rate===0.75} onClick={()=>player.setRate(0.75)}>慢速</button><button type="button" aria-pressed={player.rate===1} onClick={()=>player.setRate(1)}>标准</button>
          </div>
        </div>
        </div>
        <AudioError player={player} id={e.id}/>
        <div className="listening-question-nav">{e.questions.map((q,i)=><button key={q.id} type="button" aria-label={'第'+(i+1)+'题'} className={[typeof answers[q.id]==='boolean'?'answered':'',focusedQuestion===i?'focused':''].filter(Boolean).join(' ')} aria-current={focusedQuestion===i?'step':undefined} onClick={()=>goToQuestion(i)}>{i+1}</button>)}{showPreviewPassage&&<button type="button" className="listening-passage-toggle" aria-expanded={showPassage} aria-controls="listening-preview-passage" onClick={()=>setShowPassage(v=>!v)}>{showPassage?'隐藏原文':'显示原文'}</button>}</div>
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
          <div className="listening-question-text"><p lang="en">{q.statement}</p>{q.notes?.length ? <small>{q.notes.map(n=>n.word+'（'+n.meaning+'）').join(' · ')}</small> : null}</div>
          <span className="listening-question-decoration" aria-hidden="true" />
        </div>
        <div className="listening-options">{[true,false].map(v=><button type="button" key={String(v)} aria-pressed={answers[q.id]===v} onClick={()=>choose(q.id,v)}>{v?<Check/>:<X/>}<strong>{v?'True':'False'}</strong><span>{v?'正确':'错误'}</span></button>)}</div>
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
      {e.questions.map((q,i)=><details key={q.id} className="listening-question listening-review-card" open={a.answers[q.id]!==q.answer?true:undefined}><summary><span className="listening-review-number">{i+1}</span><span className="listening-review-statement" lang="en">{q.statement}</span><span className={a.answers[q.id]===q.answer?'correct':'incorrect'} aria-label={a.answers[q.id]===q.answer?'答对':'答错'}>{a.answers[q.id]===q.answer?<Check/>:<X/>}</span><ChevronDown className="listening-review-chevron" aria-hidden="true"/></summary><p className="listening-explanation">你的答案：{label(a.answers[q.id])}<br/>正确答案：{label(q.answer)}</p><p className="listening-evidence"><AudioButton player={player} id={q.id+'-evidence'} content={q.evidence} label="朗读原文依据"/>{q.evidence}</p><AudioError player={player} id={q.id+'-evidence'}/><p className="listening-explanation">{q.explanation}</p></details>)}
      <article className="listening-question listening-result-passage"><header><h2><Headphones aria-hidden="true"/>听力原文</h2><AudioButton player={player} id={e.id} content={e.passage} label="朗读原文"/></header><AudioError player={player} id={e.id}/><p lang="en">{e.passage}</p><div className="listening-result-translation"><h2>中文翻译</h2><p className="listening-explanation">{e.translation}</p></div></article>
      <div className="listening-result-actions"><button type="button" className="listening-secondary" onClick={()=>open(e)}>重新练习</button><button type="button" className="listening-primary" onClick={()=>next?open(next):back()}>{next?'下一篇练习':'返回列表'}</button></div>
      </div>
    </section>
  }
  const activeWord = wordPractice.kind === 'list' ? null : WORD_PRACTICES.find(item => item.id === wordPractice.id) || null
  const wordQuestion = wordPractice.kind === 'quiz' && activeWord ? activeWord.questions[wordPractice.index] : null
  const wordScore = wordPractice.kind === 'done' ? wordPractice.answers.reduce((sum, answer, index) => sum + (answer === activeWord?.questions[index].answer ? 1 : 0), 0) : 0
  const wordDetailOpen = learningTab === 'words' && wordPractice.kind !== 'list' && Boolean(activeWord)
  return <section className={`schedule-page listening-page${wordDetailOpen ? ' word-detail-page' : ''}`}>
    {!wordDetailOpen && <ListeningBanner />}
    <div className="listening-content">
      {!wordDetailOpen && <div className="english-learning-switch" role="group" aria-label="英语学习内容">
        <button type="button" aria-pressed={learningTab === 'listening'} onClick={() => { setLearningTab('listening'); setWordPractice({ kind: 'list' }) }}><Headphones aria-hidden="true"/>听力</button>
        <button type="button" aria-pressed={learningTab === 'words'} onClick={() => setLearningTab('words')}><BookOpen aria-hidden="true"/>单词</button>
      </div>}
      {learningTab === 'words' && wordPractice.kind !== 'list' && activeWord ? <section className="word-practice-panel">
        <header className="listening-subhead word-practice-subhead"><button type="button" className="app-back-button" onClick={() => setWordPractice({ kind: 'list' })} aria-label="返回单词列表"><ArrowLeft aria-hidden="true" /></button><h1>单词练习</h1><span className="listening-practice-progress">{wordPractice.kind === 'quiz' ? (wordPractice.index + 1) + ' / ' + activeWord.questions.length : wordScore + ' / ' + activeWord.questions.length}</span></header>
        {wordPractice.kind === 'quiz' && wordQuestion ? <>
          <div className="word-practice-heading"><span>{activeWord.group}</span><h2>{activeWord.word} <small>{activeWord.meaning}</small></h2><p>第 {wordPractice.index + 1} / {activeWord.questions.length} 题</p></div>
          <div className="word-quiz-scene" role="img" aria-label={wordQuestion.sceneLabel}><span aria-hidden="true">{wordQuestion.scene}</span><small>{wordQuestion.sceneLabel}</small></div>
          <article className="word-quiz-card"><h3>{wordQuestion.prompt}</h3><div className="word-quiz-options">{wordQuestion.choices.map((choice,index)=><button key={choice} type="button" aria-pressed={wordPractice.answers[wordPractice.index] === index} className={wordPractice.answers[wordPractice.index] === index ? (index === wordQuestion.answer ? 'is-correct' : 'is-wrong') : ''} onClick={() => setWordPractice(current => { if (current.kind !== 'quiz') return current; const answers = [...current.answers]; answers[current.index] = index; return { ...current, answers } })}>{choice}</button>)}</div>
          {wordPractice.answers[wordPractice.index] !== undefined && <p className={wordPractice.answers[wordPractice.index] === wordQuestion.answer ? 'word-quiz-feedback is-correct' : 'word-quiz-feedback is-wrong'}>{wordPractice.answers[wordPractice.index] === wordQuestion.answer ? '答对啦！' : '再记一下：'}{wordQuestion.explanation}</p>}
          <button type="button" className="listening-primary word-quiz-next" disabled={wordPractice.answers[wordPractice.index] === undefined} onClick={() => wordPractice.index + 1 < activeWord.questions.length ? setWordPractice({ ...wordPractice, index: wordPractice.index + 1 }) : setWordPractice({ kind: 'done', id: activeWord.id, answers: wordPractice.answers })}>{wordPractice.index + 1 === activeWord.questions.length ? '查看结果' : '下一题'}</button></article>
        </> : <div className="word-practice-result"><div className="word-result-star" aria-hidden="true">{wordScore === activeWord.questions.length ? '🌟' : '✨'}</div><h2>{wordScore} / {activeWord.questions.length}</h2><p>{wordScore === activeWord.questions.length ? '全答对啦，真棒！' : '练习完成，再复习一下这些词吧。'}</p><button type="button" className="listening-primary" onClick={() => setWordPractice({ kind: 'quiz', id: activeWord.id, index: 0, answers: [] })}>再练一次</button></div>}
      </section> : learningTab === 'words' ? <div className="word-practice-list">
        <div className="word-list-intro"><h2>单词练一练</h2><p>点开一个单词，完成 3 道小练习</p></div>
        {WORD_PRACTICES.map(item => <button key={item.id} type="button" className="word-practice-list-item" onClick={() => setWordPractice({ kind: 'quiz', id: item.id, index: 0, answers: [] })}><span className="word-list-symbol" aria-hidden="true">{item.group === '位置词' ? '📍' : '👋'}</span><span className="word-list-copy"><strong lang="en">{item.word}</strong><small>{item.meaning} · {item.group}</small></span><span className="word-list-count">3题</span><span className="word-list-arrow" aria-hidden="true">›</span></button>)}
      </div> : <div className="listening-list">
        {visible.map((e,index)=>{
          const draft=state.drafts[e.id]||{}
          const inProgress=e.questions.some(q=>typeof draft[q.id]==='boolean')
          const done=completed(state,e)
          const status=inProgress?'进行中':done?'已完成':'未练习'
          return <button key={e.id} type="button" className="listening-card" onClick={()=>open(e)} aria-label={e.title+'，'+status}>
            <span className="listening-unit">{exerciseBadge(e)}</span><span className="listening-art listening-list-headphones" aria-hidden="true" style={{backgroundPosition:`${(index % 3) * 50}% ${Math.floor((index % 6) / 3) * 100}%`}} />
            <span className="listening-card-copy"><strong>{e.title}</strong><small><Clock3/>5道判断题 · 约{e.minutes}分钟</small></span>
          </button>
        })}
      </div>}
    </div>
  </section>
}
