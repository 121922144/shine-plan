'use client'

import { useEffect, useRef, useState } from 'react'
import { Cloud, Copy, Eye, EyeOff } from 'lucide-react'
import type { Slot } from '../domain'

export type BackupInfo = { backedUpAt: number; courseCount: number }
export type BackupResult = BackupInfo & { code: string }
export type RestoreResult = { slots: Slot[]; backedUpAt: number }
export type BackupActions = {
  ready: boolean
  courseCount: number
  getInfo: () => Promise<(BackupInfo & { code?: string }) | null>
  create: () => Promise<BackupResult>
  repairCode: (code?: string) => Promise<BackupResult>
  read: (code: string) => Promise<RestoreResult>
  apply: (slots: Slot[]) => void
  remove: () => Promise<void>
}

const formatDate = (value: number) => new Date(value).toLocaleString('zh-CN', { hour12: false })

export function ScheduleBackupCard({ actions, scope = 'device' }: { actions: BackupActions; scope?: 'device' | 'account' }) {
  const [info, setInfo] = useState<BackupInfo | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [checking, setChecking] = useState(true)
  const [code, setCode] = useState('')
  const [showCode, setShowCode] = useState(false)
  const [legacyCode, setLegacyCode] = useState('')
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
    if (info && !window.confirm('更新备份将用当前课表替换之前的备份，恢复码保持不变。确定继续吗？')) return
    const result = await actions.create()
    setInfo(result); setLoaded(true); setCode(result.code)
    setMessage(info ? '备份已更新，恢复码保持不变。' : '备份成功，恢复码可在此随时查看和复制。')
  })
  const repair = (oldCode?: string) => perform(async () => {
    if (!oldCode && !window.confirm('旧恢复码无法找回。重新生成将使旧码失效，但不会改变备份中的课程。确定继续吗？')) return
    const result = await actions.repairCode(oldCode)
    setInfo(result); setCode(result.code); setLegacyCode(''); setShowCode(false)
    setMessage(oldCode ? '已保存原有恢复码。' : '已生成新的恢复码，原备份课表不变。')
  })
  const restore = () => perform(async () => {
    const result = await actions.read(restoreCode.trim())
    if (!mounted.current) return
    if (!window.confirm(`找到 ${formatDate(result.backedUpAt)} 的备份（${result.slots.length} 节课程）。恢复将覆盖当前课表，但不会改变日期提醒或通知设置。确定恢复吗？`)) return
    actions.apply(result.slots)
    setRestoreCode(''); setMessage('课表已恢复到本机，正在同步云端。')
  })
  const remove = () => perform(async () => {
    if (!window.confirm(scope === 'account' ? '确定删除账号云端备份？所有已登录设备都无法再用该恢复码恢复，当前课表不受影响。' : '确定删除本设备的云端备份？旧恢复码将失效，当前课表不受影响。')) return
    await actions.remove()
    setInfo(null); setLoaded(true); setCode(''); setShowCode(false); setLegacyCode(''); setMessage('备份已删除。')
  })
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setError(false); setMessage('恢复码已复制。') }
    catch { setShowCode(true); requestAnimationFrame(() => { codeRef.current?.focus(); codeRef.current?.select() }); setMessage('请长按或手动复制已选中的恢复码。') }
  }

  return <article className="settings-card schedule-backup-card">
    <div className="setting-row">
      <span className="setting-icon blue"><Cloud /></span>
      <div><h3>课表备份与恢复</h3><p>{!actions.ready ? '联网同步后可使用' : info ? `最近备份：${formatDate(info.backedUpAt)} · ${info.courseCount} 节` : loaded ? '还没有备份' : checking ? '正在读取备份状态…' : '未能读取备份状态'}</p></div>
      <button type="button" className="reminder-test-button" disabled={!actions.ready || !actions.courseCount || busy || checking || !loaded || Boolean(info && !code)} onClick={create}>{busy ? '处理中…' : info ? '更新备份' : '备份课表'}</button>
    </div>
    <div className="schedule-backup-details">
      <p>保存课程名称、星期、节次及上下课时间。更新备份不会更换恢复码，清空当前课表不会删除备份。</p>
      {loaded && !info && <p className="backup-code-hint">首次备份后将生成专属恢复码。{!actions.courseCount && ' 请先导入课表。'}</p>}
      {code && <div className="backup-code-box">
        <label htmlFor="schedule-recovery-code">我的恢复码</label>
        <div className="backup-input-row backup-code-row">
          <input id="schedule-recovery-code" ref={codeRef} type={showCode ? 'text' : 'password'} value={code} readOnly autoComplete="off" onFocus={(event) => { if (showCode) event.target.select() }} />
          <button type="button" className="reminder-test-button backup-code-toggle" onClick={() => setShowCode(value => !value)} aria-label={showCode ? '隐藏恢复码' : '查看恢复码'} aria-pressed={showCode}>{showCode ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          <button type="button" className="reminder-test-button" onClick={copy}><Copy size={13} /> 复制</button>
        </div>
        <p>{scope === 'account' ? '恢复码已加密保存，登录同一邮箱即可查看。请勿分享给他人。' : '恢复码已加密保存，当前设备联网后可随时查看。换设备或清除浏览器数据前请先复制保存。'}</p>
      </div>}
      {info && !code && <div className="backup-code-box">
        <label htmlFor="legacy-recovery-code">我的恢复码</label>
        <p>旧版只保存了恢复码的校验值。如果还保留原码，可粘贴保存；否则可重新生成，备份的课程不会改变。</p>
        <div className="backup-input-row">
          <input id="legacy-recovery-code" value={legacyCode} onChange={event => setLegacyCode(event.target.value)} placeholder="粘贴旧恢复码" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} disabled={!actions.ready || busy} />
          <button type="button" className="reminder-test-button" disabled={!actions.ready || busy || !legacyCode.trim()} onClick={() => repair(legacyCode.trim())}>保存旧码</button>
        </div>
        <button type="button" className="reminder-test-button backup-regenerate-button" disabled={!actions.ready || busy} onClick={() => repair()}>重新生成恢复码</button>
      </div>}
      <form className="backup-restore-form" onSubmit={(event) => { event.preventDefault(); void restore() }}>
        <label htmlFor="schedule-restore-code">从备份恢复</label>
        <div className="backup-input-row"><input id="schedule-restore-code" value={restoreCode} onChange={(event) => setRestoreCode(event.target.value)} placeholder="粘贴恢复码" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} disabled={!actions.ready || busy} /><button className="reminder-test-button" type="submit" disabled={!actions.ready || !restoreCode.trim() || busy}>恢复课表</button></div>
      </form>
      {info && <button type="button" className="backup-delete-button" disabled={!actions.ready || busy} onClick={remove}>{scope === 'account' ? '删除账号备份' : '删除本设备的备份'}</button>}
      {message && <p className={error ? 'backup-message error' : 'backup-message'} role={error ? 'alert' : 'status'}>{message}</p>}
    </div>
  </article>
}
