'use client'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, CheckCircle2, ChevronRight, Circle, Gift, History, Minus, Pencil, Plus, Trash2, X } from 'lucide-react'
import { earnedToday, jarLevel, type DailyTask, type StarJar, type StarJarAction, type StarRecord } from './starJarState'
import type { StarJarStore } from './useStarJars'

const ASSETS = '/assets/star-jars/'
const todayTasks: { id: DailyTask; label: string }[] = [
  { id: 'viewed', label: '查看明天课程' }, { id: 'packed', label: '整理好书包' }, { id: 'prepared', label: '准备好明天用品' },
]
const id = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
type Panel = { type: 'new' } | { type: 'detail' | 'edit'; jarId: string } | { type: 'tasks' } | { type: 'history' }

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return <dialog ref={ref} className="star-dialog" aria-label={title}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="star-dialog-body">
      <header className="star-dialog-heading"><h2>{title}</h2><button type="button" aria-label="关闭" onClick={onClose}><X size={21} /></button></header>
      {children}
    </div>
  </dialog>
}

function JarForm({ jar, onSave, onCancel }: { jar?: StarJar; onSave: (values: Pick<StarJar, 'name' | 'target' | 'reward'>) => string | null; onCancel: () => void }) {
  const [name, setName] = useState(jar?.name || '')
  const [target, setTarget] = useState(String(jar?.target ?? 200))
  const [reward, setReward] = useState(jar?.reward || '')
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(onSave({ name, target: Number(target), reward }) || '')
  }
  return <form onSubmit={submit} className="star-form">
    <label>星星罐名称<input required value={name} maxLength={24} onChange={e => setName(e.target.value)} placeholder="例如：日常表现" /></label>
    <label>集满需要多少颗星星？<input type="number" inputMode="numeric" required min={1} max={100000} step={1} value={target} onChange={e => setTarget(e.target.value)} /></label>
    <div className="star-presets">{[50, 100, 200, 300].map(n => <button type="button" key={n} onClick={() => setTarget(String(n))} aria-pressed={Number(target) === n}>{n} 颗</button>)}</div>
    <label>集满后的奖励<input required value={reward} maxLength={80} onChange={e => setReward(e.target.value)} placeholder="例如：周末一起去公园" /></label>
    {error && <p className="star-form-error" role="alert">{error}</p>}
    <div className="star-actions"><button className="star-secondary" type="button" onClick={onCancel}>取消</button><button className="star-primary" type="submit">{jar ? '保存修改' : '创建星星罐'}</button></div>
  </form>
}

function Records({ records, showJar = false }: { records: StarRecord[]; showJar?: boolean }) {
  return records.length === 0 ? <p className="star-record-empty">还没有记录</p> : <ul className="star-records">
    {records.map(record => <li key={record.id}><div><strong>{showJar ? record.jarName + ' · ' : ''}{record.kind === 'redeem' ? '兑换奖励' : record.kind === 'adjust' ? '星星调整' : '获得星星'}</strong><small>{new Date(record.time).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}{record.note ? ' · ' + record.note : ''}</small></div><b className={record.delta > 0 ? 'star-positive' : ''}>{record.delta > 0 ? '+' : ''}{record.delta}</b></li>)}
  </ul>
}
function JarDetail({ jar, records, onAction, onEdit, onClose, onNotify }: {
  jar: StarJar; records: StarRecord[]; onAction: (action: StarJarAction) => string | null; onEdit: () => void; onClose: () => void; onNotify: (text: string) => void
}) {
  const [amount, setAmount] = useState('1')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const change = (kind: 'earn' | 'adjust') => {
    const result = onAction({ type: kind, id: jar.id, amount: Number(amount), note, recordId: id(), time: Date.now() })
    setError(result || '')
    if (!result) { setNote(''); onNotify(kind === 'earn' ? '星星已放入罐子！' : '星星已调整') }
  }
  const redeem = () => {
    if (!window.confirm(`消耗 ${jar.target} 颗星星兑换「${jar.reward}」？剩余星星会保留。`)) return
    const result = onAction({ type: 'redeem', id: jar.id, recordId: id(), time: Date.now() })
    setError(result || '')
    if (!result) onNotify('奖励兑换成功！')
  }
  return <>
    <div className="star-detail-hero"><img src={ASSETS + 'star-jar-' + jarLevel(jar) + '.webp'} alt="" /><div><strong>{jar.points} <small>/ {jar.target} 颗</small></strong><progress max={jar.target} value={Math.min(jar.points, jar.target)} aria-label="收集进度" /><p>集满奖励：{jar.reward}</p><span>{jar.points >= jar.target ? '星星罐已集满！' : `再收集 ${jar.target - jar.points} 颗就能兑换`}</span></div></div>
    {jar.points >= jar.target && <button type="button" className="star-primary star-redeem-wide" onClick={redeem}><Gift size={18} /> 兑换奖励</button>}
    <div className="star-form">
      <label>记录星星数量<input type="number" inputMode="numeric" min={1} max={1000000} step={1} value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <div className="star-presets">{[1, 2, 5, 10].map(n => <button type="button" key={n} aria-pressed={Number(amount) === n} onClick={() => setAmount(String(n))}>+{n}</button>)}</div>
      <label>记录原因（选填）<input value={note} maxLength={80} onChange={e => setNote(e.target.value)} placeholder="例如：主动完成阅读" /></label>
      {error && <p className="star-form-error" role="alert">{error}</p>}
      <div className="star-actions"><button type="button" className="star-secondary" onClick={() => change('adjust')}><Minus size={16} />扣除调整</button><button type="button" className="star-primary" onClick={() => change('earn')}><Plus size={16} />增加星星</button></div>
    </div>
    <h3 className="star-record-heading">最近记录</h3><Records records={records.slice(0, 12)} />
    <div className="star-management"><button type="button" onClick={onEdit}><Pencil size={16} /> 编辑星星罐</button><button type="button" onClick={() => {
      if (!window.confirm(`确定删除「${jar.name}」？罐内星星将被删除，历史记录会保留。`)) return
      const result = onAction({ type: 'delete', id: jar.id })
      if (result) setError(result)
      else { onClose(); onNotify('已删除星星罐') }
    }}><Trash2 size={16} /> 删除</button></div>
  </>
}

// Paint the treehouse as one continuous scene, independently of the buttons.
function StarTreehouseScene({ shelves }: { shelves: number }) {
  const uid = useId()
  const clip = (name: string) => `url(#${uid}-${name})`
  const extra = Math.max(0, shelves - 1)
  const source = ASSETS + 'treehouse-stage-continuous.webp'
  if (!extra) return <img className="star-stage-art" src={source} alt="" width="854" height="1842" />
  // Only additional shelves need compositing. Their overlap is hidden in
  // the shadow under the previous shelf; the original header and footer
  // remain part of the same illustration.
  const stride = 312
  return <svg className="star-stage-art" viewBox={`0 0 854 ${1842 + extra * stride}`} width="854" height={1842 + extra * stride} aria-hidden="true" focusable="false">
    <defs>
      <image id={uid + '-art'} href={source} width="854" height="1842" />
      <clipPath id={uid + '-top'}><rect width="854" height="856" /></clipPath>
      <clipPath id={uid + '-shelf'}><rect y="510" width="854" height="346" /></clipPath>
      <linearGradient id={uid + '-fade'} gradientUnits="userSpaceOnUse" x1="0" y1="510" x2="0" y2="544"><stop stopColor="white" stopOpacity="0" /><stop offset="1" stopColor="white" /></linearGradient>
      <mask id={uid + '-join'} maskUnits="userSpaceOnUse" x="0" y="510" width="854" height="1332"><rect y="510" width="854" height="1332" fill={clip('fade')} /></mask>
    </defs>
    <use href={'#' + uid + '-art'} clipPath={clip('top')} />
    {Array.from({ length: extra }, (_, i) => <g key={i} transform={`translate(0 ${(i + 1) * stride})`}>
      <use href={'#' + uid + '-art'} mask={clip('join')} clipPath={i === extra - 1 ? undefined : clip('shelf')} />
    </g>)}
  </svg>
}

export default function StarJarPage({ store, day, onBack, onViewTomorrow, onNotify }: {
  store: StarJarStore; day: string; onBack: () => void; onViewTomorrow: () => void; onNotify: (message: string) => void
}) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const { state, ready, error, dispatch } = store
  const today = earnedToday(state, day)
  const tasks = state.tasks[day] || []
  const currentJar = panel && 'jarId' in panel ? state.jars.find(jar => jar.id === panel.jarId) : undefined
  const act = (action: StarJarAction) => {
    try { dispatch(action); return null }
    catch (error) { return error instanceof Error ? error.message : '保存失败，请检查本机存储空间' }
  }
  const setTask = (task: DailyTask, completed: boolean) => {
    const result = act({ type: 'task', day, task, completed })
    if (result) onNotify(result)
    return !result
  }
  const redeem = (jar: StarJar) => {
    if (!window.confirm(`消耗 ${jar.target} 颗星星兑换「${jar.reward}」？剩余星星会保留。`)) return
    const err = act({ type: 'redeem', id: jar.id, recordId: id(), time: Date.now() })
    onNotify(err || '奖励兑换成功！')
  }
  return <section className="star-treehouse" aria-label="我的星星罐">
    <StarTreehouseScene shelves={ready ? state.jars.length : 0} />
    <header className="star-treehouse-header">
      <button type="button" className="star-back" aria-label="返回首页" onClick={onBack}><ArrowLeft size={20} /></button>
      <h1>我的星星罐</h1>
      <button type="button" className="star-new-top" disabled={!ready} onClick={() => setPanel({ type: 'new' })}><Plus size={16} /> 新建</button>
      <div className="star-today"><span>今天收获</span><strong><span aria-hidden="true">★</span> {today}<small>颗</small></strong><button type="button" disabled={!ready} onClick={() => setPanel({ type: 'tasks' })}>今日任务 {tasks.length}/3 <ChevronRight size={12} /></button></div>
    </header>
    {!ready && <div className="star-status" role={error ? 'alert' : 'status'}>{error || '正在读取你的星星罐…'}</div>}
    {ready && state.jars.length === 0 && <div className="star-empty-row"><div><h2>还没有星星罐</h2><p>创建一个专属小目标，开始收集星星吧！</p></div></div>}
    {ready && state.jars.map(jar => {
      const full = jar.points >= jar.target
      return <article className={`star-shelf-row${full ? ' star-shelf-full' : ''}`} key={jar.id}>
        <button type="button" className="star-jar-open" onClick={() => setPanel({ type: 'detail', jarId: jar.id })} aria-label={`${jar.name}，${jar.points}/${jar.target} 颗星，查看详情`}>
          <img className="star-jar-art" src={ASSETS + 'star-jar-' + jarLevel(jar) + '.webp'} alt="" width="384" height="432" />
          <div className="star-plaque"><img src={ASSETS + 'treehouse-progress-plaque.webp'} alt="" width="960" height="480" /><div className="star-plaque-copy"><h2>{jar.name}</h2><p><strong>{jar.points}</strong> / {jar.target}</p><progress max={jar.target} value={Math.min(jar.points, jar.target)} aria-label={jar.name + '收集进度'} /></div></div>
          {!full && <span className="star-row-hint">点击收集星星 <ChevronRight size={12} /></span>}
        </button>
        {full && <button type="button" className="star-redeem" onClick={() => redeem(jar)}><Gift size={16} /> 可兑换</button>}
      </article>
    })}
    <footer className="star-treehouse-footer">
      <div className="star-footer-scene">
      <button type="button" className="star-new-chest" disabled={!ready} onClick={() => setPanel({ type: 'new' })}><Plus size={20} /> 新建星星罐</button>
      <button type="button" className="star-history" disabled={!ready} onClick={() => setPanel({ type: 'history' })}><History size={14} /> 收集与兑换记录</button>
      </div>
      <div className="star-floor-extension" aria-hidden="true" />
    </footer>
    {panel?.type === 'new' && <Modal title="新建星星罐" onClose={() => setPanel(null)}><JarForm onCancel={() => setPanel(null)} onSave={jar => {
      const result = act({ type: 'create', id: id(), jar })
      if (!result) { setPanel(null); onNotify('星星罐创建成功！') }
      return result
    }} /></Modal>}
    {panel?.type === 'detail' && currentJar && <Modal title={currentJar.name} onClose={() => setPanel(null)}><JarDetail jar={currentJar} records={state.records.filter(record => record.jarId === currentJar.id)} onAction={act} onEdit={() => setPanel({ type: 'edit', jarId: currentJar.id })} onClose={() => setPanel(null)} onNotify={onNotify} /></Modal>}
    {panel?.type === 'edit' && currentJar && <Modal title="编辑星星罐" onClose={() => setPanel(null)}><JarForm key={currentJar.id} jar={currentJar} onCancel={() => setPanel({ type: 'detail', jarId: currentJar.id })} onSave={jar => {
      const result = act({ type: 'edit', id: currentJar.id, jar })
      if (!result) { setPanel({ type: 'detail', jarId: currentJar.id }); onNotify('已保存修改') }
      return result
    }} /></Modal>}
    {panel?.type === 'tasks' && <Modal title="今日小目标" onClose={() => setPanel(null)}><div className="shine-task-checklist star-task-checklist">{todayTasks.map(task => <button type="button" key={task.id} aria-pressed={tasks.includes(task.id)} onClick={() => setTask(task.id, !tasks.includes(task.id))}>{tasks.includes(task.id) ? <CheckCircle2 /> : <Circle />}<span>{task.label}</span></button>)}</div><button type="button" className="star-secondary star-redeem-wide" onClick={() => {
      if (setTask('viewed', true)) { setPanel(null); onViewTomorrow() }
    }}>查看明天课程 <ChevronRight size={16} /></button><p className="star-task-note">今日任务每日更新，完成任务后可以由家长在相应星星罐中记录奖励星星。</p></Modal>}
    {panel?.type === 'history' && <Modal title="收集与兑换记录" onClose={() => setPanel(null)}><Records records={state.records} showJar /></Modal>}
  </section>
}
