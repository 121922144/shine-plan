'use client'
import { createAuthClient } from '@neon/auth/next'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Slot } from '../domain'

export const authClient = createAuthClient()
type Remote = { slots: Slot[] | null; revision: number | null }
type Meta = { userId: string; revision: number; serialized: string }
type Status = 'idle' | 'loading' | 'ready' | 'conflict' | 'error'
const META_KEY = 'bag-plan.account-sync.v1'
const serialize = (slots: Slot[]) => JSON.stringify(slots)
function readMeta(): Meta | null {
  try { return JSON.parse(localStorage.getItem(META_KEY) || 'null') } catch { return null }
}
function remember(meta: Meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)) } catch { /* cloud still works */ }
}

class AccountError extends Error {
  constructor(message: string, public status: number) { super(message) }
}
async function request<T>(method: string, token?: string, body?: unknown): Promise<T> {
  const headers = new Headers()
  if (token) headers.set('authorization', 'Bearer ' + token)
  if (body !== undefined) headers.set('content-type', 'application/json')
  const response = await fetch('/api/account/schedule', { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin', cache: 'no-store' })
  const result = await response.json().catch(() => ({})) as { error?: string } & T
  if (!response.ok) throw new AccountError(result.error || '账号课表同步失败，请稍后重试', response.status)
  return result as T
}

export function useAccountSchedule({ cloudReady, slots, setSlots, deviceToken }: {
  cloudReady: boolean; slots: Slot[]; setSlots: (slots: Slot[]) => void; deviceToken: () => Promise<string>
}) {
  const session = authClient.useSession()
  const user = session.data?.user?.emailVerified ? session.data.user : null
  const userId = user?.id || ''
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState('')
  const [remote, setRemote] = useState<Remote | null>(null)
  const [retry, setRetry] = useState(0)
  const active = useRef<Meta | null>(null)
  const current = useRef({ userId, slots, status, cloudReady })
  current.current = { userId, slots, status, cloudReady }
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const serial = useRef(0)
  const pending = useRef(0)
  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    pending.current += 1
    const next = queue.current.then(task).finally(() => { pending.current -= 1 })
    queue.current = next.catch(() => undefined)
    return next
  }, [])

  const accept = useCallback(async (id: string, result: Remote, takeCloud: boolean) => {
    if (current.current.userId !== id || result.revision === null || !result.slots) throw new Error('账号状态已改变')
    // Keep device notification rights distinct from account sessions/schedules.
    const before = serialize(current.current.slots)
    await request('POST', await deviceToken())
    if (current.current.userId !== id) return
    if (takeCloud && before !== serialize(current.current.slots)) {
      active.current = null; setRemote(result); setStatus('conflict'); setMessage('本机课表刚刚修改，请确认保留哪一份。'); return
    }
    const meta = { userId: id, revision: result.revision, serialized: serialize(result.slots) }
    active.current = meta; remember(meta)
    if (takeCloud) setSlots(result.slots)
    setRemote(null); setStatus('ready'); setMessage('账号课表已同步')
  }, [deviceToken, setSlots])

  const conflict = useCallback((result: Remote, notice = '') => {
    active.current = null
    setRemote(result); setStatus('conflict')
    setMessage(notice || (result.slots === null ? '首次登录，请确认将本机课表绑定到邮箱。' : '本机与账号的课表不一致，请选择保留哪一份。'))
  }, [])

  useEffect(() => {
    active.current = null; setRemote(null)
    if (!userId) { setStatus('idle'); setMessage(''); return }
    if (!cloudReady) { setStatus('loading'); setMessage('正在读取本机课表…'); return }
    const generation = ++serial.current
    setStatus('loading'); setMessage('正在读取账号课表…')
    void enqueue(async () => {
      const fresh = () => generation === serial.current && current.current.userId === userId
      if (!fresh()) return
      try {
        const result = await request<Remote>('GET')
        if (!fresh()) return
        const local = current.current.slots
        const localJson = serialize(local)
        const prior = readMeta()
        if (result.slots === null) {
          if (local.length) { conflict(result); return }
          const saved = await request<Remote>('PUT', undefined, { slots: [], revision: null })
          if (fresh()) await accept(userId, saved, false)
        } else if (localJson === serialize(result.slots)) {
          await accept(userId, result, false)
        } else if ((prior?.userId === userId && prior.serialized === localJson) || (!local.length && prior?.userId !== userId)) {
          await accept(userId, result, true)
        } else {
          // A stale device snapshot can differ from the last synced account.
          // Do not infer a local edit from that difference; require confirmation.
          conflict(result)
        }
      } catch (error) {
        if (!fresh()) return
        if (error instanceof AccountError && error.status === 409) {
          const latest = await request<Remote>('GET').catch(() => null)
          if (fresh() && latest) { conflict(latest); return }
        }
        setStatus('error'); setMessage(error instanceof Error ? error.message : '账号课表读取失败')
      }
    })
    return () => { serial.current += 1 }
  }, [userId, cloudReady, retry, enqueue, accept, conflict])

  const choose = useCallback((useLocal: boolean) => enqueue(async () => {
    const id = current.current.userId
    if (!id || current.current.status !== 'conflict' || !remote) return
    setStatus('loading'); setMessage('正在绑定课表…')
    try {
      const latest = await request<Remote>('GET')
      if (current.current.userId !== id) return
      if (latest.revision !== remote.revision) { conflict(latest, '账号课表刚刚有更新，请再次确认。'); return }
      const result = useLocal
        ? await request<Remote>('PUT', undefined, { slots: current.current.slots, revision: latest.revision })
        : latest
      if (current.current.userId === id) await accept(id, result, !useLocal)
    } catch (error) {
      if (current.current.userId !== id) return
      setStatus('error'); setMessage(error instanceof Error ? error.message : '绑定课表失败')
    }
  }), [remote, enqueue, accept, conflict])

  const saveNow = useCallback((nextSlots: Slot[]) => {
    const id = current.current.userId
    return enqueue(async () => {
    if (!id || current.current.userId !== id) return
    const meta = active.current
    if (!meta || meta.userId !== id) throw new Error('请先在设置中确认账号课表')
    const next = serialize(nextSlots)
    if (next === meta.serialized) return
    try {
      const result = await request<Remote>('PUT', undefined, { slots: nextSlots, revision: meta.revision })
      if (current.current.userId !== id || result.revision === null) return
      const updated = { userId: id, revision: result.revision, serialized: next }
      active.current = updated; remember(updated); setMessage('账号课表已同步')
    } catch (error) {
      if (current.current.userId !== id) return
      if (error instanceof AccountError && error.status === 409) {
        const latest = await request<Remote>('GET').catch(() => null)
        if (latest) conflict(latest, '另一台设备已修改课表，请确认保留哪一份。')
        else { active.current = null; setStatus('error'); setMessage('课表同步失败，请重试') }
      } else { active.current = null; setStatus('error'); setMessage('账号课表尚未同步，请重试') }
      throw error
    }
    })
  }, [enqueue, conflict])

  useEffect(() => {
    const meta = active.current
    if (status !== 'ready' || !userId || meta?.userId !== userId || meta.serialized === serialize(slots)) return
    const timer = window.setTimeout(() => { void saveNow(slots).catch(() => undefined) }, 500)
    return () => window.clearTimeout(timer)
  }, [status, userId, slots, saveNow])

  // An idle device pulls changes on focus and periodically while visible.
  // Never pull over an unsaved local edit; all writes use compare-and-swap.
  useEffect(() => {
    if (status !== 'ready' || !userId) return
    const pull = () => {
      if (document.visibilityState !== 'visible' || pending.current) return
      const before = active.current
      if (!before || serialize(current.current.slots) !== before.serialized) return
      void enqueue(async () => {
        try {
          const result = await request<Remote>('GET')
          if (current.current.userId !== userId || active.current !== before || serialize(current.current.slots) !== before.serialized) return
          if (result.revision !== before.revision && result.slots !== null && result.revision !== null) {
            await accept(userId, result, true)
          }
        } catch { /* keep present timetable; explicit retry remains available */ }
      })
    }
    window.addEventListener('focus', pull)
    document.addEventListener('visibilitychange', pull)
    const id = window.setInterval(pull, 30000)
    return () => { window.removeEventListener('focus', pull); document.removeEventListener('visibilitychange', pull); window.clearInterval(id) }
  }, [status, userId, enqueue, accept])

  const signOut = () => enqueue(async () => {
    if (!window.confirm('退出登录后，当前课表仍保留在本机，但不会继续跨设备同步。确定退出？')) return
    await request('DELETE', await deviceToken())
    const result = await authClient.signOut()
    if (result.error) throw new Error('退出登录失败，请重试')
    active.current = null
    try { localStorage.removeItem(META_KEY) } catch { /* no effect on account */ }
  })
  return { user, loading: session.isPending, status, message, remote, connected: Boolean(userId && status === 'ready' && active.current?.userId === userId), choose, retry: () => setRetry(value => value + 1), saveNow, signOut }
}
export type AccountSync = ReturnType<typeof useAccountSchedule>
