'use client'
import { AppDialog } from '../components/common/AppDialog'
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { ArrowLeft, Gift, History, Minus, Pencil, Plus, Trash2, X } from 'lucide-react'
import { STAR_JAR_LIMITS, completedStarJars, earnedToday, jarArtLevel, type JarArtLevel, type StarJar, type StarJarAction, type StarRecord } from './starJarState'
import type { StarJarStore } from './useStarJars'
import { StarTreehouseScene, StarJarSkeleton } from '../components/star-jars/StarTreehouseShell'

const ASSETS = '/assets/star-jars/'
const ART_LEVELS: JarArtLevel[] = [0, 1, 2, 25, 4, 50, 75, 100]
const jarArtUrl = (level: JarArtLevel) => ASSETS + 'star-jar-' + level + '.webp'
// Keep decoded images referenced for the lifetime of the module.
let artPreload: Promise<HTMLImageElement[]> | undefined
function preloadJarArt() {
  if (!artPreload) {
    artPreload = Promise.all([...ART_LEVELS.map(jarArtUrl), ASSETS + 'star-token.webp'].map(async url => {
      const img = new Image()
      img.src = url
      if (typeof img.decode === 'function') await img.decode()
      else if (!img.complete) await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('图片加载失败'))
      })
      if (!img.naturalWidth) throw new Error('图片加载失败')
      return img
    })).catch(error => { artPreload = undefined; throw error })
  }
  return artPreload
}
const id = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
type Panel = { type: 'new' } | { type: 'detail' | 'edit'; jarId: string } | { type: 'history' }

function Modal({ title, onClose, children, collection = false, fixedHeight = false }: { title: string; onClose: () => void; children: ReactNode; collection?: boolean; fixedHeight?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    titleRef.current?.focus({ preventScroll: true })
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return <AppDialog ref={ref} className={['star-dialog', collection && 'star-collection-dialog', fixedHeight && 'star-detail-dialog'].filter(Boolean).join(' ')} aria-label={title}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="star-dialog-body">
      <header className="star-dialog-heading"><h2 ref={titleRef} tabIndex={-1} autoFocus>{title}</h2><button type="button" aria-label="关闭" onClick={onClose}><X size={20} /></button></header>
      {collection ? children : <div className="star-dialog-scroll">{children}</div>}
    </div>
  </AppDialog>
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
    {records.map(record => <li key={record.id}><div><strong>{showJar ? record.jarName + ' · ' : ''}{record.kind === 'redeem' ? '兑换奖励' : record.kind === 'adjust' ? '扣除星星' : '获得星星'}</strong><small>{new Date(record.time).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}{record.note ? ' · ' + record.note : ''}</small></div><b className={record.delta > 0 ? 'star-positive' : ''}>{record.delta > 0 ? '+' : ''}{record.delta}</b></li>)}
  </ul>
}
const COLLECTION_SWIPE_WIDTH = 80
type CompletedJar = ReturnType<typeof completedStarJars>[number]
type CollectionGesture = { pointerId: number; x: number; y: number; startOffset: number; axis: 'pending' | 'horizontal' | 'vertical' }

function SwipeCompletedCard({ jar, open, onOpenChange, onDelete }: {
  jar: CompletedJar; open: boolean; onOpenChange: (open: boolean) => void; onDelete: () => void
}) {
  const actionId = useId()
  const gesture = useRef<CollectionGesture | null>(null)
  const suppressClick = useRef(false)
  const [dragOffset, setDragOffset] = useState<number | null>(null)
  const offset = dragOffset ?? (open ? COLLECTION_SWIPE_WIDTH : 0)
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!event.isPrimary || event.button !== 0) return
    suppressClick.current = false
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, startOffset: open ? COLLECTION_SWIPE_WIDTH : 0, axis: 'pending' }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current
    if (!g || g.pointerId !== event.pointerId) return
    const dx = event.clientX - g.x, dy = event.clientY - g.y
    if (g.axis === 'pending' && Math.max(Math.abs(dx), Math.abs(dy)) >= 8) {
      g.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'horizontal' : 'vertical'
      suppressClick.current = true
      if (g.axis === 'horizontal' && !open) onOpenChange(false)
    }
    if (g.axis !== 'horizontal') return
    setDragOffset(Math.max(0, Math.min(COLLECTION_SWIPE_WIDTH, g.startOffset - dx)))
  }
  const finish = (event: ReactPointerEvent<HTMLElement>, cancelled = false) => {
    const g = gesture.current
    if (!g || g.pointerId !== event.pointerId) return
    gesture.current = null
    setDragOffset(null)
    if (g.axis === 'horizontal' && !cancelled) {
      const next = Math.max(0, Math.min(COLLECTION_SWIPE_WIDTH, g.startOffset - (event.clientX - g.x)))
      onOpenChange(next >= COLLECTION_SWIPE_WIDTH * .45)
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  return <div className="star-completed-swipe" style={{ '--star-swipe-width': COLLECTION_SWIPE_WIDTH + 'px' } as CSSProperties}>
    <div className="star-completed-swipe-actions" aria-hidden={!open}>
      <button id={actionId} type="button" className="star-completed-delete" tabIndex={open ? 0 : -1} disabled={!open} aria-label={'删除收藏：' + jar.name} onClick={onDelete}><Trash2 size={20} /><span>删除</span></button>
    </div>
    <article className="star-completed-card star-completed-swipe-card" role="button" tabIndex={0} aria-expanded={open} aria-controls={actionId} aria-label={jar.name + '，已兑换 ' + jar.target + ' 颗星星，奖励：' + (jar.reward || '未记录') + '，左滑或按回车显示删除操作'}
      data-dragging={dragOffset !== null ? 'true' : undefined}
      style={{ transform: 'translateX(-' + offset + 'px)' }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={event => finish(event)} onPointerCancel={event => finish(event, true)} onLostPointerCapture={event => finish(event, true)}
      onClick={() => { if (!suppressClick.current) onOpenChange(!open); suppressClick.current = false }}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft') { event.preventDefault(); onOpenChange(true) }
        else if (event.key === 'ArrowRight' || (event.key === 'Escape' && open)) { event.preventDefault(); event.stopPropagation(); onOpenChange(false) }
        else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenChange(!open) }
      }}>
      <img src={ASSETS + 'star-jar-100.webp'} alt="" loading="lazy" draggable={false} />
      <div><h3>{jar.name}</h3><strong>{jar.target} / {jar.target} 颗</strong><span className="star-completed-badge"><Gift size={13} /> 已兑换</span><p>奖励：{jar.reward || '未记录'}</p><small>{new Date(jar.time).toLocaleString('zh-CN', {year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small></div>
    </article>
  </div>
}
function StarCollection({ state, onAction }: { state: StarJarStore['state']; onAction: (action: StarJarAction) => string | null }) {
  const [tab, setTab] = useState<'completed' | 'history'>('completed')
  const [limit, setLimit] = useState(30)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null)
  const completed = completedStarJars(state)
  const total = completed.reduce((sum, jar) => sum + jar.target, 0)
  const count = tab === 'completed' ? completed.length : state.records.length
  const removeCompleted = (jar: (typeof completed)[number]) => {
    if (!window.confirm(`确定删除「${jar.name}」的这次星星罐收藏？已兑换的奖励及收集与兑换记录会保留。`)) return
    const error = onAction({ type: 'delete-completed', id: jar.id })
    setFailed(Boolean(error))
    setNotice(error || '已删除该星星罐收藏')
    if (!error) setOpenSwipeId(null)
  }
  return <>
    <div className="star-collection-tabs" role="group" aria-label="星星收藏分类">
      <button type="button" aria-pressed={tab === 'completed'} onClick={() => { setTab('completed'); setLimit(30); setNotice(''); setOpenSwipeId(null) }}>已集满 ({completed.length})</button>
      <button type="button" aria-pressed={tab === 'history'} onClick={() => { setTab('history'); setLimit(30); setNotice(''); setOpenSwipeId(null) }}>收集与兑换记录</button>
    </div>
    <div className="star-collection-scroll" key={tab} tabIndex={0} role="region" aria-label={tab === 'completed' ? '已集满星星罐列表' : '收集与兑换记录列表'}>
    {tab === 'completed' ? <>
      <div className="star-collection-summary"><img src={ASSETS + 'star-jar-100.webp'} alt="" /><div><strong>已收集 {completed.length} 罐星星</strong><span>收藏星星 {total} 颗 · 每一罐都是成长的见证</span></div></div>
      {completed.length > 0 && <p className="star-collection-swipe-hint">左滑星星罐卡片可删除</p>}
      {notice && <p className={failed ? 'star-form-error' : 'star-completed-notice'} role={failed ? 'alert' : 'status'}>{notice}</p>}
      {!completed.length ? <div className="star-collection-empty"><p>还没有已兑换的星星罐</p><span>集满并兑换奖励后，就会收藏在这里啦！</span></div> :
        <div className="star-collection-grid">
          {completed.slice(0, limit).map(jar => <SwipeCompletedCard key={jar.id} jar={jar} open={openSwipeId === jar.id}
            onOpenChange={open => setOpenSwipeId(open ? jar.id : null)} onDelete={() => removeCompleted(jar)} />)}
        </div>}
    </> : <Records records={state.records.slice(0, limit)} showJar />}
    {count > limit && <button className="star-secondary star-collection-more" type="button" onClick={() => setLimit(n => n + 30)}>查看更多（剩余 {count - limit} 条）</button>}
    </div>
  </>
}
type StarDrop = { jarId: string; id: string; amount: number }

// These eight illustrated sprites share the same 384 × 432 artboard. The
// originals are preserved; only the one- and two-star states are new.
const GLASS_CLEAR_BOTTOM: Record<JarArtLevel, number> = { 0: 363, 1: 213, 2: 225, 25: 239, 4: 177, 50: 173, 75: 145, 100: 116 }
function StarJarArt({ jar, drop, className = '' }: { jar: StarJar; drop?: StarDrop; className?: string }) {
  const uid = useId()
  const stage = jarArtLevel(jar)
  const full = jar.points >= jar.target
  const activeDrop = drop?.jarId === jar.id ? drop : undefined
  const beforeStage = activeDrop ? jarArtLevel({ ...jar, points: Math.max(0, jar.points - activeDrop.amount) }) : stage
  const changedStage = activeDrop && beforeStage !== stage
  const stages = changedStage ? [beforeStage, stage] : [stage]
  const token = ASSETS + 'star-token.webp'
  const sprite = (level: JarArtLevel, position: number) => <image key={level}
    className={changedStage ? (position === 0 ? 'star-jar-art-before' : 'star-jar-art-after') : undefined}
    href={jarArtUrl(level)} width="384" height="432"
    mask={level < 100 ? `url(#${uid}-glass-mask-${level})` : undefined} />
  return <span className={`star-jar-visual ${className}${full ? ' star-jar-filled' : ''}`} aria-hidden="true" data-art-stage={stage}>
    <svg className="star-jar-contents" viewBox="0 0 384 432" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={uid + '-interior'}><path d="M121 125 Q192 119 263 125 Q307 140 307 181 L307 315 Q307 354 273 364 Q192 379 111 364 Q77 354 77 315 L77 181 Q77 140 121 125Z" /></clipPath>
        <filter id={uid + '-glass-feather'} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8" /></filter>
        {stages.filter(level => level < 100).map(level => <g key={level}>
          {/* Let the treehouse show through the glass above the stars.
              Preserve the original painted star faces and glass highlights. */}
          <linearGradient id={uid + '-clear-' + level} gradientUnits="userSpaceOnUse" x1="0" y1={Math.max(125, GLASS_CLEAR_BOTTOM[level] - 82)} x2="0" y2={GLASS_CLEAR_BOTTOM[level] + 9}>
            <stop stopColor="#535353" />
            <stop offset=".35" stopColor="#777777" />
            <stop offset=".72" stopColor="#d0d0d0" />
            <stop offset="1" stopColor="white" />
          </linearGradient>
          <mask id={uid + '-glass-mask-' + level} maskUnits="userSpaceOnUse" x="0" y="0" width="384" height="432">
            <rect width="384" height="432" fill="white" />
            <path d="M130 139 Q192 128 254 139 Q299 151 299 181 L299 315 Q299 344 269 355 Q192 371 115 355 Q85 344 85 315 L85 181 Q85 151 130 139Z" fill={level === 0 ? '#535353' : `url(#${uid}-clear-${level})`} filter={`url(#${uid}-glass-feather)`} />
          </mask>
        </g>)}
      </defs>
      {stages.map(sprite)}
      {activeDrop && <g clipPath={`url(#${uid}-interior)`}>
        {Array.from({ length: Math.min(2, activeDrop.amount) }, (_, i) => <g key={activeDrop.id + '-' + i}
          className="star-token-drop-extra"
          style={{ '--fall-distance': '-200px', animationDelay: `${i * 95}ms` } as CSSProperties}>
          <image className="star-pile-token" href={token} x={i === 0 ? 130 : 171} y={i === 0 ? 248 : 220} width="124" height="124" />
        </g>)}
      </g>}
    </svg>
  </span>
}

const redeemNotice = (jar: StarJar) => `兑换「${jar.reward}」？集满的星星罐将收藏到「已集满」。${jar.points > jar.target ? '原有超额星星会保留在树屋。' : '兑换后从树屋移除。'}`
function JarDetail({ jar, records, drop, onAction, onEdit, onClose, onNotify }: {
  jar: StarJar; records: StarRecord[]; drop?: StarDrop; onAction: (action: StarJarAction) => string | null; onEdit: () => void; onClose: () => void; onNotify: (text: string) => void
}) {
  const [amount, setAmount] = useState('1')
  const amountRef = useRef<HTMLInputElement>(null)
  const presets = [1, 2, 5, 10]
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const remaining = Math.max(0, jar.target - jar.points)
  const selectedAmount = Number(amount)
  const validAmount = Number.isInteger(selectedAmount) && selectedAmount >= 1 && selectedAmount <= STAR_JAR_LIMITS.points
  const earnAmount = validAmount ? Math.min(selectedAmount, remaining) : 0
  const change = (kind: 'earn' | 'adjust') => {
    setError('')
    setFeedback('')
    if (!validAmount) { setError('星星数量必须为正整数，且不能超过 1000000'); return }
    if (kind === 'adjust') {
      if (selectedAmount > jar.points) { setError(`当前只有 ${jar.points} 颗星星，不足以扣除 ${selectedAmount} 颗。`); return }
      if (!window.confirm(`确定从「${jar.name}」扣除 ${selectedAmount} 颗星星吗？`)) return
    }
    const result = onAction({ type: kind, id: jar.id, amount: selectedAmount, note, recordId: id(), time: Date.now() })
    setError(result || '')
    if (!result) {
      setNote('')
      if (kind === 'adjust') {
        const message = `已扣除 ${selectedAmount} 颗星星`
        setFeedback(message)
        onNotify(message)
      }
    }
  }
  const redeem = () => {
    if (!window.confirm(redeemNotice(jar))) return
    setFeedback('')
    const result = onAction({ type: 'redeem', id: jar.id, recordId: id(), time: Date.now() })
    setError(result || '')
    if (!result) { onClose(); onNotify('兑换成功！已收藏一罐星星') }
  }
  return <>
    <div className="star-detail-hero"><StarJarArt jar={jar} drop={drop} /><div><strong>{jar.points} <small>/ {jar.target} 颗</small></strong><progress max={jar.target} value={Math.min(jar.points, jar.target)} aria-label="收集进度" /><p>集满奖励：{jar.reward}</p><span>{jar.points >= jar.target ? '星星罐已集满！' : `再收集 ${jar.target - jar.points} 颗就能兑换`}</span></div></div>
    {jar.points >= jar.target && <button type="button" className="star-primary star-redeem-wide" onClick={redeem}><Gift size={18} /> 兑换奖励</button>}
    <div className="star-form">
      <label>本次增减星星数量<input ref={amountRef} type="number" inputMode="numeric" min={1} max={STAR_JAR_LIMITS.points} step={1} value={amount} placeholder="请输入星星数量" onChange={e => { setAmount(e.target.value); setError(''); setFeedback('') }} /></label>
      <div className="star-presets">{presets.map(n => <button type="button" key={n} aria-pressed={selectedAmount === n} onClick={() => { setAmount(String(n)); setError(''); setFeedback('') }}>{n} 颗</button>)}<button type="button" aria-pressed={!presets.includes(selectedAmount)} onClick={() => { if (presets.includes(selectedAmount)) setAmount(''); setError(''); setFeedback(''); amountRef.current?.focus() }}>自定义</button></div>
      <p className="star-capacity-note">可选择快捷数量，或直接输入自定义数量。</p>
      <label>记录原因（选填）<input value={note} maxLength={80} onChange={e => setNote(e.target.value)} placeholder="例如：主动完成阅读" /></label>
      {remaining === 0 ? <p className="star-capacity-note">{jar.points > jar.target ? '已集满，原有超额星星将在兑换后保留。' : '星星罐已集满，兑换后将收藏到已集满。'}</p> : Number(amount) > remaining ? <p className="star-capacity-note">本次最多增加 {remaining} 颗，超出部分不会计入。</p> : null}
      {error && <p className="star-form-error" role="alert">{error}</p>}
      <div className="star-actions star-count-actions"><button type="button" className="star-secondary" onClick={() => change('adjust')}><Minus size={16} /><span>{validAmount ? `扣除 ${selectedAmount} 颗` : '扣除星星'}</span></button><button type="button" className="star-primary" disabled={remaining === 0} onClick={() => change('earn')}><Plus size={16} /><span>{earnAmount > 0 ? `增加 ${earnAmount} 颗` : '增加星星'}</span></button></div>
      {feedback && <p className="star-action-feedback" role="status">{feedback}</p>}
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

export default function StarJarPage({ store, day, onBack, onNotify }: {
  store: StarJarStore; day: string; onBack: () => void; onNotify: (message: string) => void
}) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const [artReady, setArtReady] = useState(false)
  const [artError, setArtError] = useState(false)
  const [artAttempt, setArtAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    preloadJarArt().then(() => { if (!cancelled) setArtReady(true) }, () => { if (!cancelled) setArtError(true) })
    return () => { cancelled = true }
  }, [artAttempt])
  // The modal and shelf have independent playback lifetimes. Accumulate
  // successfully saved rewards until the detail dialog is dismissed.
  const [drop, setDrop] = useState<StarDrop>()
  const [shelfDrop, setShelfDrop] = useState<StarDrop>()
  const pendingDrop = useRef<StarDrop | undefined>(undefined)
  useEffect(() => {
    if (!drop) return
    const timer = window.setTimeout(() => setDrop(undefined), 1150)
    return () => window.clearTimeout(timer)
  }, [drop])
  useEffect(() => {
    if (!shelfDrop) return
    const timer = window.setTimeout(() => setShelfDrop(undefined), 1150)
    return () => window.clearTimeout(timer)
  }, [shelfDrop])
  const closePanel = () => {
    const pending = pendingDrop.current
    pendingDrop.current = undefined
    setPanel(null)
    setDrop(undefined)
    if (pending && pending.amount > 0) setShelfDrop(pending)
  }
  const { state, ready, error, dispatch } = store
  const today = earnedToday(state, day)
  const completedCount = completedStarJars(state).length
  const currentJar = panel && 'jarId' in panel ? state.jars.find(jar => jar.id === panel.jarId) : undefined
  const act = (action: StarJarAction) => {
    try {
      const next = dispatch(action)
      if (action.type === 'earn') {
        const actual = next.records.find(record => record.id === action.recordId)?.delta ?? 0
        if (actual <= 0) return null
        const added = { jarId: action.id, id: action.recordId, amount: actual }
        setDrop(added)
        const pending = pendingDrop.current
        pendingDrop.current = { ...added, amount: added.amount + (pending?.jarId === action.id ? pending.amount : 0) }
        onNotify(actual < action.amount ? `已增加 ${actual} 颗，星星罐集满啦！` : '星星已放入罐子！')
      } else if (action.type === 'adjust' || action.type === 'redeem' || action.type === 'edit' || action.type === 'delete') {
        setDrop(undefined)
        setShelfDrop(undefined)
        const pending = pendingDrop.current
        if (pending?.jarId === action.id) {
          if (action.type === 'adjust') {
            const remaining = Math.max(0, pending.amount - action.amount)
            pendingDrop.current = remaining ? { ...pending, amount: remaining } : undefined
          } else if (action.type === 'redeem' || action.type === 'delete') pendingDrop.current = undefined
        }
      }
      return null
    }
    catch (error) { return error instanceof Error ? error.message : '保存失败，请检查本机存储空间' }
  }
  const redeem = (jar: StarJar) => {
    if (!window.confirm(redeemNotice(jar))) return
    const err = act({ type: 'redeem', id: jar.id, recordId: id(), time: Date.now() })
    onNotify(err || '兑换成功！已收藏一罐星星')
  }
  if (artError) return <section className="star-treehouse" aria-label="星星罐加载失败"><div className="star-status" role="alert"><p>星星罐图片加载失败，请重试。</p><button className="star-primary" onClick={() => { setArtError(false); setArtAttempt(n => n + 1) }}>重新加载</button><button className="star-secondary" onClick={onBack}>返回首页</button></div></section>
  if (!artReady || (!ready && !error)) return <StarJarSkeleton onBack={onBack} />
  return <section className="star-treehouse" aria-label="我的星星罐">
    <StarTreehouseScene shelves={ready ? state.jars.length : 0} />
    <header className="star-treehouse-header">
      <button type="button" className="star-back" aria-label="返回首页" onClick={onBack}><ArrowLeft size={20} /></button>
      <h1>我的星星罐</h1>
      <button type="button" className="star-new-top" disabled={!ready} onClick={() => setPanel({ type: 'new' })}><Plus size={16} /> 新建</button>
      <div className="star-today">
        <span>今天收获</span>
        <strong data-digits={Math.min(String(today).length, 8)}>
          <svg className="star-today-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M16 3.4 20.1 11.3 29 12.7 22.6 19.1 24.1 28 16 23.8 7.9 28 9.4 19.1 3 12.7 11.9 11.3Z" fill="#ffcf36" stroke="#fff5c1" strokeWidth="2.6" strokeLinejoin="round" /></svg>
          <span className="star-today-number">{today}</span><small>颗</small>
          <svg className="star-today-sparkle" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.8Q13.5 9 21.2 12Q13.5 15 12 21.2Q10.5 15 2.8 12Q10.5 9 12 2.8Z" fill="#ffd344" stroke="#fff6ce" strokeWidth="2" strokeLinejoin="round" /></svg>
        </strong>
      </div>
    </header>
    {!ready && <div className="star-status" role={error ? 'alert' : 'status'}>{error || '正在读取你的星星罐…'}</div>}
    {ready && state.jars.length === 0 && <div className="star-empty-row"><div><h2>还没有星星罐</h2><p>创建一个专属小目标，开始收集星星吧！</p></div></div>}
    {ready && state.jars.map(jar => {
      const full = jar.points >= jar.target
      return <article className={`star-shelf-row${full ? ' star-shelf-full' : ''}`} key={jar.id}>
        <button type="button" className="star-jar-open" onClick={() => { setShelfDrop(undefined); setPanel({ type: 'detail', jarId: jar.id }) }} aria-label={`${jar.name}，${jar.points}/${jar.target} 颗星，查看详情`}>
          <StarJarArt className="star-jar-art" jar={jar} drop={shelfDrop} />
          <div className="star-plaque"><img src={ASSETS + 'star-jar-plaque-rounded.webp'} alt="" width="360" height="303" /><div className="star-plaque-copy"><h2>{jar.name}</h2><p className={String(jar.points).length + String(jar.target).length > 10 ? 'star-plaque-count-long' : undefined}><strong>{jar.points}</strong> / {jar.target}</p><progress max={jar.target} value={Math.min(jar.points, jar.target)} aria-label={jar.name + '收集进度'} /></div></div>
        </button>
        {full && <button type="button" className="star-redeem" onClick={() => redeem(jar)}><Gift size={16} /> 可兑换</button>}
      </article>
    })}
    <footer className="star-treehouse-footer">
      <div className="star-footer-scene">
      <button type="button" className="star-new-chest" disabled={!ready} onClick={() => setPanel({ type: 'new' })}><Plus size={20} /> 新建星星罐</button>
      <button type="button" className="star-history" disabled={!ready} onClick={() => setPanel({ type: 'history' })}><History size={14} /> 已集满 {completedCount} 罐 · 记录</button>
      </div>
      <div className="star-floor-extension" aria-hidden="true" />
    </footer>
    {panel?.type === 'new' && <Modal title="新建星星罐" onClose={() => setPanel(null)}><JarForm onCancel={() => setPanel(null)} onSave={jar => {
      const result = act({ type: 'create', id: id(), jar })
      if (!result) { setPanel(null); onNotify('星星罐创建成功！') }
      return result
    }} /></Modal>}
    {panel?.type === 'detail' && currentJar && <Modal title={currentJar.name} fixedHeight onClose={closePanel}><JarDetail jar={currentJar} drop={drop} records={state.records.filter(record => record.jarId === currentJar.id)} onAction={act} onEdit={() => setPanel({ type: 'edit', jarId: currentJar.id })} onClose={closePanel} onNotify={onNotify} /></Modal>}
    {panel?.type === 'edit' && currentJar && <Modal title="编辑星星罐" onClose={closePanel}><JarForm key={currentJar.id} jar={currentJar} onCancel={() => setPanel({ type: 'detail', jarId: currentJar.id })} onSave={jar => {
      const result = act({ type: 'edit', id: currentJar.id, jar })
      if (!result) { setPanel({ type: 'detail', jarId: currentJar.id }); onNotify('已保存修改') }
      return result
    }} /></Modal>}
    {panel?.type === 'history' && <Modal title="星星罐记录" collection onClose={() => setPanel(null)}><StarCollection state={state} onAction={act} /></Modal>}
  </section>
}
