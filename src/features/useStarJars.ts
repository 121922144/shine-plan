'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { applyStarJarAction, emptyStarJarState, parseStarJarState, type StarJarAction, type StarJarState } from './starJarState'

const PREFIX = 'shine-plan.star-jars.v1.'
export const starJarStorageKey = (accountId: string) => PREFIX + (accountId ? 'account.' + accountId : 'device')
type Loaded = { key: string; state: StarJarState; error: string }
export function useStarJars(accountId: string, ready: boolean) {
  const key = ready ? starJarStorageKey(accountId) : ''
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const currentKey = useRef(key)
  currentKey.current = key
  useEffect(() => {
    if (!key) return
    const read = () => {
      try { setLoaded({ key, state: parseStarJarState(localStorage.getItem(key)), error: '' }) }
      catch { setLoaded({ key, state: emptyStarJarState(), error: '无法读取本机星星罐，请检查浏览器存储权限。原数据不会被覆盖。' }) }
    }
    read()
    const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) read() }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key])
  const dispatch = useCallback((action: StarJarAction) => {
    if (!key || currentKey.current !== key) throw new Error('正在读取星星罐，请稍后再试')
    // Read the latest saved snapshot before each operation; persist before reporting success.
    const next = applyStarJarAction(parseStarJarState(localStorage.getItem(key)), action)
    localStorage.setItem(key, JSON.stringify(next))
    setLoaded({ key, state: next, error: '' })
    return next
  }, [key])
  return { state: loaded?.key === key ? loaded.state : emptyStarJarState(), ready: Boolean(key && loaded?.key === key && !loaded.error), error: loaded?.key === key ? loaded.error : '', dispatch, scopeKey: key }
}
export type StarJarStore = ReturnType<typeof useStarJars>
