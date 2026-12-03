'use client'

import { useEffect, useRef, useState } from 'react'
import { Cloud, Copy } from 'lucide-react'
import type { Slot } from '../domain'

export type BackupInfo = { backedUpAt: number; courseCount: number }
export type BackupResult = BackupInfo & { code: string }
export type RestoreResult = { slots: Slot[]; backedUpAt: number }
export type BackupActions = {
  ready: boolean
  courseCount: number
  getInfo: () => Promise<(BackupInfo & { code?: string }) | null>
  create: () => Promise<BackupResult>
  read: (code: string) => Promise<RestoreResult>
  apply: (slots: Slot[]) => void
  remove: () => Promise<void>
}

const formatDate = (value: number) => new Date(value).toLocaleString('zh-CN', { hour12: false })

export function ScheduleBackupCard({ actions }: { actions: BackupActions }) {
  const [info, setInfo] = useState<BackupInfo | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [checking, setChecking] = useState(true)
  const [code, setCode] = useState('')
  const [restoreCode, setRestoreCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const lock = useRef(false)
  const codeRef = useRef<HTMLInputElement>(null)
  const mounted = useRef(false)
  const getInfo = actions.getInfo

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    if (!actions.ready) return
    let canceled = false
    setChecking(true)
    getInfo().then((result) => {
      if (!canceled) { setInfo(result); setLoaded(true); setCode(result?.code || '') }
    }).catch(() => {
      if (!canceled) { setError(true); setMessage('暂时无法读取备份状态，请联网后重试') }
    }).finally(() => { if (!canceled) setChecking(false) })
    return () => { canceled = true }
  }, [actions.ready, getInfo])

  const perform = async (task: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true; setBusy(true); setMessage(''); setError(false)
    try { await task() }
    catch (reason) { setError(true); setMessage(reason instanceof Error ? reason.message : '操作失败，请重试') }
    finally { lock.current = false; setBusy(false) }
  }

  const create = () => perform(async () => {
    if ((!loaded || info) && !window.confirm('创建新备份会替换本设备之前的备份，旧恢复码将失效。确定继续吗？')) return
    const result = await actions.create()
    setInfo(result); setLoaded(true); setCode(result.code)
    setMessage('备份成功，请复制并妥善保存恢复码。')
  })
  const restore = () => perform(async () => {
    const result = await actions.read(restoreCode.trim())
    if (!mounted.current) return
    if (!window.confirm(`找到 ${formatDate(result.backedUpAt)} 的备份（${result.slots.length} 节课程）。恢复将覆盖当前课表，但不会改变日期提醒或通知设置。确定恢复吗？`)) return
    actions.apply(result.slots)
    setRestoreCode(''); setMessage('课表已恢复到本机，正在同步云端。')
  })
  const remove = () => perform(async () => {
    if (!window.confirm('确定删除本设备的云端备份？旧恢复码将失效，当前课表不受影响。')) return
    await actions.remove()
    setInfo(null); setLoaded(true); setCode(''); setMessage('备份已删除。')
  })
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setError(false); setMessage('恢复码已复制。') }
    catch { codeRef.current?.focus(); codeRef.current?.select(); setMessage('请长按或手动复制已选中的恢复码。') }
  }

  return <article className="settings-card schedule-backup-card">
    <div className="setting-row">
      <span className="setting-icon blue"><Cloud /></span>
      <div><h3>课表备份与恢复</h3><p>{!actions.ready ? '联网同步后可使用' : info ? `最近备份：${formatDate(info.backedUpAt)} · ${info.courseCount} 节` : loaded ? '还没有备份' : checking ? '正在读取备份状态…' : '未能读取备份状态'}</p></div>
      <button type="button" className="reminder-test-button" disabled={!actions.ready || !actions.courseCount || busy || checking} onClick={create}>{busy ? '处理中…' : '备份课表'}</button>
    </div>
    <div className="schedule-backup-details">
      <p>保存课程名称、星期、节次及上下课时间。重新备份会替换旧备份，清空当前课表不会删除备份。</p>
      {code && <div className="backup-code-box">
        <label htmlFor="schedule-recovery-code">恢复码</label>
        <div className="backup-input-row"><input id="schedule-recovery-code" ref={codeRef} value={code} readOnly onFocus={(event) => event.target.select()} /><button type="button" className="reminder-test-button" onClick={copy}><Copy size={13} /> 复制</button></div>
        <p>请复制并保存到安全的地方，不要分享给他人。清除浏览器数据也会清除本机恢复码。</p>
      </div>}
      <form className="backup-restore-form" onSubmit={(event) => { event.preventDefault(); void restore() }}>
        <label htmlFor="schedule-restore-code">从备份恢复</label>
        <div className="backup-input-row"><input id="schedule-restore-code" value={restoreCode} onChange={(event) => setRestoreCode(event.target.value)} placeholder="粘贴恢复码" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} disabled={!actions.ready || busy} /><button className="reminder-test-button" type="submit" disabled={!actions.ready || !restoreCode.trim() || busy}>恢复课表</button></div>
      </form>
      {info && <button type="button" className="backup-delete-button" disabled={!actions.ready || busy} onClick={remove}>删除本设备的备份</button>}
      {message && <p className={error ? 'backup-message error' : 'backup-message'} role={error ? 'alert' : 'status'}>{message}</p>}
    </div>
  </article>
}
