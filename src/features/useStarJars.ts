'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { applyStarJarAction, emptyStarJarState, parseStarJarState, type StarJarAction, type StarJarState } from './starJarState'
import { decideStarJarSync, hasStarJarData, serializeStarJars, type StarJarLocal, type StarJarRemote } from './starJarSyncModel'

const PREFIX = 'shine-plan.star-jars.v1.'
export const starJarStorageKey = (accountId: string) => PREFIX + (accountId ? 'account.' + accountId : 'device')
const syncKey = (key: string) => key + '.sync'
const initialLocal = (state: StarJarState): StarJarLocal => ({ state, baseRevision: null, baseSerialized: null })
function readLocal(key: string, account: boolean): StarJarLocal {
  if (account) {
    const raw = localStorage.getItem(syncKey(key))
    if (raw !== null) {
      const value = JSON.parse(raw) as StarJarLocal
      if (!value.state || (value.baseRevision !== null && (!Number.isSafeInteger(value.baseRevision) || value.baseRevision < 1)) || (value.baseRevision === null ? value.baseSerialized !== null : typeof value.baseSerialized !== 'string')) throw new Error('本机同步数据格式不正确')
      return { ...value, state: parseStarJarState(JSON.stringify(value.state)) }
    }
  }
  return initialLocal(parseStarJarState(localStorage.getItem(key)))
}
function writeLocal(key: string, account: boolean, value: StarJarLocal) {
  const storageKey = account ? syncKey(key) : key
  const raw = JSON.stringify(account ? value : value.state)
  if (localStorage.getItem(storageKey) !== raw) localStorage.setItem(storageKey, raw)
}
function archiveLocal(key: string, value: StarJarLocal) {
  localStorage.setItem(key + '.recovery', JSON.stringify({ savedAt: Date.now(), state: value.state }))
}
const starJarError = z.object({ error: z.string().optional() })
const starJarRemoteResponse = z.object({
  state: z.unknown(),
  revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
  backedUpAt: z.number().int().nonnegative().nullable().optional(),
})
export type StarJarBackupPreview = { state: StarJarState; revision: number; backedUpAt: number }
async function request(userId: string, method = 'GET', body?: unknown, signal?: AbortSignal, readBackup = false): Promise<StarJarRemote> {
  const headers = new Headers({ 'x-star-account': userId })
  if (body !== undefined) headers.set('content-type', 'application/json')
  const response = await fetch('/api/account/star-jars' + (readBackup ? '?backup=1' : ''), { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', credentials: 'same-origin', signal })
  const raw: unknown = await response.json().catch(() => ({}))
  if (!response.ok) {
    const failure = starJarError.safeParse(raw)
    throw new Error((failure.success && failure.data.error) || '星星罐云端连接失败')
  }
  const parsed = starJarRemoteResponse.safeParse(raw)
  if (!parsed.success) throw new Error('云端数据格式不正确')
  const value = parsed.data
  if (value.state === undefined || (value.state === null) !== (value.revision === null)) throw new Error('云端数据格式不正确')
  return { state: value.state === null ? null : parseStarJarState(JSON.stringify(value.state)), revision: value.revision, backedUpAt: value.backedUpAt ?? null }
}
type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'conflict'
type View = { key: string; local: StarJarLocal; error: string; status: SyncStatus; remote: StarJarRemote | null; message: string }
type Controller = { key: string; kick: () => void; choose: (local: boolean) => Promise<void>; backup: (preview?: StarJarBackupPreview) => Promise<void>; readBackup: () => Promise<StarJarBackupPreview>; recover: () => Promise<void>; importDevice: () => Promise<void> }
export function useStarJars(accountId: string, ready: boolean) {
  const key = ready ? starJarStorageKey(accountId) : ''
  const [view, setView] = useState<View | null>(null)
  const current = useRef(key)
  current.current = key
  const controller = useRef<Controller | null>(null)

  useEffect(() => {
    if (!key) return
    const account = Boolean(accountId)
    const abort = new AbortController()
    let alive = true, busy = false, pending = false
    let timer: number | undefined
    let remote: StarJarRemote | null = null
    let status: SyncStatus = account ? 'syncing' : 'local'
    let message = account ? '正在连接账号星星罐…' : '星星罐保存在本机'
    const active = () => alive && current.current === key
    const read = () => readLocal(key, account)
    const publish = (error = '') => {
      if (!active()) return
      try { setView({ key, local: read(), error, status, remote, message }) }
      catch { setView({ key, local: initialLocal(emptyStarJarState()), error: '无法读取本机星星罐，原数据不会被覆盖。', status, remote, message }) }
    }
    const announce = (next: SyncStatus, notice: string) => { status = next; message = notice; publish() }
    const sameLocal = (a: StarJarLocal, b: StarJarLocal) => JSON.stringify(a) === JSON.stringify(b)
    const ensureActive = () => { if (!active()) throw new Error('账号已切换') }
    const accept = (value: StarJarRemote, before: StarJarLocal, pushed = false) => {
      ensureActive()
      if (!value.state || value.revision === null) throw new Error('云端星星罐不存在')
      remote = value
      const latest = read()
      const baseSerialized = serializeStarJars(value.state)
      if (sameLocal(latest, before)) {
        writeLocal(key, account, { state: value.state, baseRevision: value.revision, baseSerialized })
      } else if (pushed && latest.baseRevision === before.baseRevision && latest.baseSerialized === before.baseSerialized) {
        // An edit while the PUT was in flight remains pending on top of the saved snapshot.
        writeLocal(key, account, { state: latest.state, baseRevision: value.revision, baseSerialized })
        pending = true
      } else {
        pending = true
        return
      }
      announce('synced', '账号星星罐已同步')
    }
    const exclusive = async (work: () => Promise<void>, manual = false) => {
      if (!active() || !account) throw new Error('请先登录账号')
      if (busy) { if (!manual) { pending = true; return }; throw new Error('正在同步，请稍后重试') }
      busy = true
      try { await work() }
      catch (error) {
        if (active()) {
          announce('offline', '星星罐尚未同步，本机数据已保留。')
          if (manual) throw error
        }
      } finally {
        busy = false
        if (pending && active()) { pending = false; kick() }
      }
    }
    const sync = () => exclusive(async () => {
      const before = read()
      const value = await request(accountId, 'GET', undefined, abort.signal)
      ensureActive()
      remote = value
      if (!sameLocal(before, read())) { pending = true; return }
      const decision = decideStarJarSync(before, value)
      if (decision === 'conflict') {
        announce('conflict', '本机和云端星星罐不一致，请在设置中确认保留哪一份。')
      } else if (decision === 'push') {
        const saved = await request(accountId, 'PUT', { state: before.state, revision: value.revision }, abort.signal)
        accept(saved, before, true)
      } else {
        accept(value, before)
      }
    })
    function kick() {
      if (!active() || !account) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { void sync().catch(() => undefined) }, 250)
    }
    const choose = (keepLocal: boolean) => exclusive(async () => {
      const shown = remote
      if (status !== 'conflict' || !shown) throw new Error('请先重新同步')
      const before = read()
      const latest = await request(accountId, 'GET', undefined, abort.signal)
      ensureActive()
      if (latest.revision !== shown.revision || !sameLocal(before, read())) {
        remote = latest; announce('conflict', '数据刚刚更新，请重新确认。'); return
      }
      if (keepLocal) {
        const saved = await request(accountId, 'PUT', { state: before.state, revision: latest.revision }, abort.signal)
        accept(saved, before, true)
      } else {
        if (!latest.state) throw new Error('云端没有可用数据')
        archiveLocal(key, before)
        accept(latest, before)
      }
    }, true)
    const readBackup = async (): Promise<StarJarBackupPreview> => {
      ensureActive()
      if (!account) throw new Error('请先登录账号')
      const snapshot = await request(accountId, 'GET', undefined, abort.signal, true)
      ensureActive()
      if (!snapshot.state || snapshot.revision === null || snapshot.backedUpAt === null) throw new Error('没有可用备份')
      return { state: snapshot.state, revision: snapshot.revision, backedUpAt: snapshot.backedUpAt }
    }
    const backup = (preview?: StarJarBackupPreview) => exclusive(async () => {
      const restore = Boolean(preview)
      const shown = remote
      const before = read()
      const latest = await request(accountId, 'GET', undefined, abort.signal)
      ensureActive()
      if (!shown || latest.backedUpAt !== shown.backedUpAt || latest.revision === null || !latest.state || serializeStarJars(before.state) !== serializeStarJars(latest.state) || !sameLocal(before, read())) {
        pending = true; throw new Error('请先完成同步，或重新确认最新备份。')
      }
      if (preview) {
        if (latest.backedUpAt !== preview.backedUpAt || latest.revision !== preview.revision) {
          pending = true; throw new Error('备份或当前星星罐已更新，请返回后重新查看备份。')
        }
        archiveLocal(key, before)
      }
      const saved = await request(accountId, 'POST', { operation: restore ? 'restore' : 'backup', revision: latest.revision, backedUpAt: latest.backedUpAt }, abort.signal)
      accept(saved, before, !restore)
    }, true)
    const replaceLocal = (source: StarJarState) => {
      ensureActive()
      const before = read()
      archiveLocal(key, before)
      writeLocal(key, account, { ...before, state: source })
      announce('syncing', '本机数据已保存，正在同步…'); kick()
    }
    const recover = () => exclusive(async () => {
      const raw = localStorage.getItem(key + '.recovery')
      if (!raw) throw new Error('没有本机恢复副本')
      replaceLocal(parseStarJarState(JSON.stringify(JSON.parse(raw).state)))
    }, true)
    const importDevice = () => exclusive(async () => {
      const before = read()
      if (hasStarJarData(before.state) || status !== 'synced') throw new Error('仅空账号且已同步时可以导入匿名数据')
      const source = readLocal(starJarStorageKey(''), false).state
      if (!hasStarJarData(source)) throw new Error('本机没有匿名星星罐')
      replaceLocal(source)
    }, true)

    controller.current = { key, kick, choose, backup, readBackup, recover, importDevice }
    publish()
    if (account) kick()
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === syncKey(key) || event.key === null) { publish(); kick() }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') kick() }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', onVisible)
    window.addEventListener('online', kick)
    document.addEventListener('visibilitychange', onVisible)
    const interval = window.setInterval(onVisible, 30000)
    return () => {
      alive = false; abort.abort(); window.clearTimeout(timer); window.clearInterval(interval)
      if (controller.current?.key === key) controller.current = null
      window.removeEventListener('storage', onStorage); window.removeEventListener('focus', onVisible); window.removeEventListener('online', kick); document.removeEventListener('visibilitychange', onVisible)
    }
  }, [key, accountId])

  const dispatch = useCallback((action: StarJarAction) => {
    if (!key || current.current !== key) throw new Error('正在读取星星罐，请稍后再试')
    const before = readLocal(key, Boolean(accountId))
    const next = applyStarJarAction(before.state, action)
    const local = { ...before, state: next }
    writeLocal(key, Boolean(accountId), local)
    setView(previous => previous?.key === key ? { ...previous, local, error: '', status: accountId && previous.status === 'synced' ? 'syncing' : previous.status, message: accountId && previous.status === 'synced' ? '本机已保存，正在同步…' : previous.message } : { key, local, error: '', status: accountId ? 'syncing' : 'local', remote: null, message: '本机已保存' })
    controller.current?.kick()
    return next
  }, [key, accountId])
  const getController = () => {
    const c = controller.current
    if (!c || c.key !== key || current.current !== key) throw new Error('账号状态已改变，请重新进入设置')
    return c
  }
  const loaded = view?.key === key ? view : null
  let canRecover = false, canImport = false
  if (accountId && key && loaded) {
    try {
      canRecover = Boolean(localStorage.getItem(key + '.recovery'))
      canImport = !hasStarJarData(loaded.local.state) && hasStarJarData(readLocal(starJarStorageKey(''), false).state)
    } catch { /* keep existing data untouched */ }
  }
  return {
    state: loaded?.local.state ?? emptyStarJarState(), ready: Boolean(key && loaded && !loaded.error), error: loaded?.error ?? '', dispatch, scopeKey: key,
    syncStatus: loaded?.status ?? (accountId ? 'syncing' : 'local'), syncMessage: loaded?.message ?? '', remote: loaded?.remote ?? null,
    canRecover, canImport,
    retry: () => getController().kick(),
    choose: (keepLocal: boolean) => getController().choose(keepLocal),
    backup: () => getController().backup(), readBackup: () => getController().readBackup(), restore: (preview: StarJarBackupPreview) => getController().backup(preview),
    recover: () => getController().recover(), importDevice: () => getController().importDevice(),
  }
}
export type StarJarStore = ReturnType<typeof useStarJars>
