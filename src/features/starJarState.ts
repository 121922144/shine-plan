export const STAR_JAR_LIMITS = { jars: 50, points: 1_000_000, target: 100_000, name: 24, reward: 80, note: 80 } as const
export type StarJar = { id: string; name: string; target: number; reward: string; points: number }
export type StarRecord = { id: string; jarId: string; jarName: string; kind: 'earn' | 'adjust' | 'redeem'; delta: number; note: string; date: string; time: number }
export type DailyTask = 'viewed' | 'packed' | 'prepared'
export type StarJarState = { version: 1; jars: StarJar[]; records: StarRecord[]; tasks: Record<string, DailyTask[]>; deletedCompletedIds?: string[] }
type JarDefinition = Pick<StarJar, 'name' | 'target' | 'reward'>
export const STAR_EARN_UNDO_MS = 5000
export const STAR_CHANGE_LOCK_MS = 2000
export type StarJarAction =
  | { type: 'create'; id: string; jar: JarDefinition }
  | { type: 'edit'; id: string; jar: JarDefinition }
  | { type: 'delete'; id: string }
  | { type: 'delete-completed'; id: string }
  | { type: 'earn' | 'adjust'; id: string; amount: number; note?: string; recordId: string; time: number }
  | { type: 'redeem'; id: string; recordId: string; time: number }
  | { type: 'undo-earn'; id: string; earnRecordId: string; time: number }
  | { type: 'task'; day: string; task: DailyTask; completed: boolean }

export const emptyStarJarState = (): StarJarState => ({ version: 1, jars: [], records: [], tasks: {} })
export function localDay(now: Date = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
const integer = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const cleanText = (v: string, max: number) => v.trim().slice(0, max)
function validatedJar(jar: JarDefinition) {
  const name = cleanText(jar.name, STAR_JAR_LIMITS.name), reward = cleanText(jar.reward, STAR_JAR_LIMITS.reward)
  if (!name || !reward) throw new Error('请填写星星罐名称和奖励')
  if (!integer(jar.target, 1, STAR_JAR_LIMITS.target)) throw new Error('目标星星数须为 1～100000 的整数')
  return { name, reward, target: jar.target }
}
export function applyStarJarAction(state: StarJarState, action: StarJarAction): StarJarState {
  if (action.type === 'task') {
    const entries = new Set(state.tasks[action.day] || [])
    if (action.completed) entries.add(action.task)
    else entries.delete(action.task)
    return { ...state, tasks: { ...state.tasks, [action.day]: [...entries] } }
  }
  if (action.type === 'create') {
    if (state.jars.length >= STAR_JAR_LIMITS.jars) throw new Error('最多可创建 50 个星星罐')
    if (state.jars.some(jar => jar.id === action.id)) throw new Error('星星罐已存在')
    return { ...state, jars: [...state.jars, { id: action.id, ...validatedJar(action.jar), points: 0 }] }
  }
  // Removing a collection entry must not undo redemption or erase its ledger.
  if (action.type === 'delete-completed') {
    if (state.deletedCompletedIds?.includes(action.id)) return state
    if (!state.records.some(record => record.id === action.id && record.kind === 'redeem' && record.delta < 0)) throw new Error('已集满的星星罐不存在，请重新打开')
    return { ...state, deletedCompletedIds: [...(state.deletedCompletedIds ?? []), action.id] }
  }
  if ('recordId' in action && state.records.some(record => record.id === action.recordId)) return state
  const jar = state.jars.find(item => item.id === action.id)
  if (!jar) throw new Error('星星罐不存在，请重新打开')
  if (action.type === 'edit') {
    const fields = validatedJar(action.jar)
    if (fields.target !== jar.target && fields.target < jar.points) throw new Error('目标不能低于现有星星数量，请先扣除调整或兑换奖励')
    return { ...state, jars: state.jars.map(item => item.id === jar.id ? { ...item, ...fields } : item) }
  }
  if (action.type === 'delete') return { ...state, jars: state.jars.filter(item => item.id !== jar.id) }
  if (action.type === 'undo-earn') {
    const record = state.records.find(item => item.jarId === jar.id)
    if (!record || record.id !== action.earnRecordId || record.kind !== 'earn' || !integer(record.delta, 1, jar.points)) throw new Error('星星记录已变更，无法撤销')
    const elapsed = action.time - record.time
    if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= STAR_EARN_UNDO_MS) throw new Error('已超过撤销时间')
    return { ...state, jars: state.jars.map(item => item.id === jar.id ? { ...item, points: item.points - record.delta } : item), records: state.records.filter(item => item.id !== record.id) }
  }
  if (action.type === 'redeem' && jar.points < jar.target) throw new Error('还没有集满星星罐')
  if (action.type !== 'redeem' && !integer(action.amount, 1, STAR_JAR_LIMITS.points)) throw new Error('星星数量必须为正整数')
  if (action.type === 'earn' && jar.points >= jar.target) throw new Error('星星罐已集满，请先兑换奖励')
  const delta = action.type === 'redeem' ? -jar.target : action.type === 'earn' ? Math.min(action.amount, jar.target - jar.points) : -action.amount
  const nextPoints = jar.points + delta
  if (!integer(nextPoints, 0, STAR_JAR_LIMITS.points)) throw new Error(nextPoints < 0 ? '星星不够扣除' : '星星数量超出上限')
  const note = action.type === 'redeem' ? jar.reward : cleanText(action.note || '', STAR_JAR_LIMITS.note)
  const record: StarRecord = {
    id: action.recordId, jarId: jar.id, jarName: jar.name, kind: action.type,
    delta, note, date: localDay(new Date(action.time)), time: action.time,
  }
  // Redemption is a completed goal, not a reset. Legacy overflow is retained
  // as an active balance so no previously earned stars disappear.
  const jars = action.type === 'redeem' && nextPoints === 0
    ? state.jars.filter(item => item.id !== jar.id)
    : state.jars.map(item => item.id === jar.id ? { ...item, points: nextPoints } : item)
  return { ...state, jars, records: [record, ...state.records] }
}
// A redemption record is an immutable snapshot of the completed jar: the
// recorded spend is its target, and note is the reward at redemption time.
// This works for historical data, even when the original jar no longer exists.
export function completedStarJars(state: StarJarState) {
  const deleted = new Set(state.deletedCompletedIds ?? [])
  return state.records.filter(record => record.kind === 'redeem' && record.delta < 0 && !deleted.has(record.id)).map(record => ({
    id: record.id, jarId: record.jarId, name: record.jarName, target: -record.delta,
    points: -record.delta, reward: record.note, time: record.time,
  }))
}
export function earnedToday(state: StarJarState, day: string) {
  return Math.max(0, state.records.filter(item => item.date === day && item.kind !== 'redeem').reduce((total, item) => total + item.delta, 0))
}
export function jarLevel(jar: Pick<StarJar, 'points' | 'target'>): 0 | 25 | 50 | 75 | 100 {
  const ratio = jar.points / jar.target
  return ratio >= 1 ? 100 : ratio >= .75 ? 75 : ratio >= .5 ? 50 : ratio >= .25 ? 25 : 0
}
// Full jars always take precedence, including targets of one to four stars.
// Otherwise show literal counts for the first four stars (25 is the legacy three-star asset).
// From five stars, use separate artwork for <25%, 25–49%, 50–74%, 75–89%, and 90–99%.
// Numeric totals, progress, and redemption remain independent of these visual stages.
export type JarArtLevel = 0 | 1 | 2 | 25 | 4 | 10 | 30 | 50 | 75 | 90 | 100
export function jarArtLevel(jar: Pick<StarJar, 'points' | 'target'>): JarArtLevel {
  if (jar.points >= jar.target) return 100
  if (jar.points <= 2) return jar.points as 0 | 1 | 2
  if (jar.points === 3) return 25
  if (jar.points === 4) return 4
  const ratio = jar.points / jar.target
  return ratio >= .9 ? 90 : ratio >= .75 ? 75 : ratio >= .5 ? 50 : ratio >= .25 ? 30 : 10
}
export function parseStarJarState(raw: string | null): StarJarState {
  if (!raw) return emptyStarJarState()
  const state = JSON.parse(raw) as StarJarState
  if (state?.version !== 1 || !Array.isArray(state.jars) || !Array.isArray(state.records) || !state.tasks || typeof state.tasks !== 'object') throw new Error('星星罐数据格式不正确')
  if (!state.jars.every(jar => typeof jar.id === 'string' && typeof jar.name === 'string' && typeof jar.reward === 'string' && integer(jar.target, 1, STAR_JAR_LIMITS.target) && integer(jar.points, 0, STAR_JAR_LIMITS.points))) throw new Error('星星罐数据格式不正确')
  if (!state.records.every(record => typeof record.id === 'string' && typeof record.jarId === 'string' && typeof record.jarName === 'string' && ['earn', 'adjust', 'redeem'].includes(record.kind) && Number.isSafeInteger(record.delta) && typeof record.note === 'string' && typeof record.date === 'string' && Number.isFinite(record.time))) throw new Error('星星记录格式不正确')
  if (state.deletedCompletedIds !== undefined) {
    const redeemIds = new Set(state.records.filter(record => record.kind === 'redeem' && record.delta < 0).map(record => record.id))
    if (!Array.isArray(state.deletedCompletedIds) || !state.deletedCompletedIds.every(id => typeof id === 'string' && redeemIds.has(id)) || new Set(state.deletedCompletedIds).size !== state.deletedCompletedIds.length) throw new Error('星星罐收藏数据格式不正确')
  }
  if (!Object.values(state.tasks).every(tasks => Array.isArray(tasks) && tasks.every(task => ['viewed','packed','prepared'].includes(task)))) throw new Error('任务数据格式不正确')
  return state
}
