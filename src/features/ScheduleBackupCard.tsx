'use client'
import { AppDialog } from '../components/common/AppDialog'

import { useEffect, useRef, useState } from 'react'
import { Archive, CalendarDays, ChevronDown, ChevronRight, Copy, Eye, EyeOff, History, X } from 'lucide-react'
import { DAY_NAMES, type Slot } from '../domain'
import { courseTimeLabel } from '../coursePresentation'

export type BackupInfo = { backedUpAt: number; courseCount: number }
export type BackupResult = BackupInfo & { code: string }
export type RestoreResult = { slots: Slot[]; backedUpAt: number }
type PendingRestore = RestoreResult & { source: 'account' | 'code' }
export type BackupActions = {
  ready: boolean
  courseCount: number
  getInfo: () => Promise<(BackupInfo & { code?: string }) | null>
  create: () => Promise<BackupResult>
  repairCode: (code?: string) => Promise<BackupResult>
  read: (code: string) => Promise<RestoreResult>
  readOwn: () => Promise<RestoreResult>
  apply: (slots: Slot[]) => void
  remove: () => Promise<void>
}

const formatDate = (value: number) => new Date(value).toLocaleString('zh-CN', { hour12: false })

function BackupPreview({ snapshot }: { snapshot: PendingRestore }) {
  return <div className="backup-preview-scroll">
    <div className="backup-preview-meta">
      <span>{snapshot.source === 'account' ? '邮箱账号 · 手动备份' : '通过恢复码找到的备份'}</span>
      <strong>{formatDate(snapshot.backedUpAt)}</strong>
      <span>共 {snapshot.slots.length} 节课程</span>
    </div>
    {Array.from({ length: 5 }, (_, index) => {
      const day = index + 1
      const courses = snapshot.slots.filter(slot => slot.day === day).sort((a, b) => a.period - b.period)
      return <section key={day} className="backup-preview-day">
        <h3>{DAY_NAMES[day]}<span>{courses.length} 节</span></h3>
        {courses.length ? <ul>
          {courses.map((slot, index) => <li key={slot.id + ':' + index}>
            <span className="backup-preview-period">第{slot.period}节</span>
            <strong>{slot.name}</strong>
            <span className="backup-preview-time">{courseTimeLabel(slot) || '未设置时间'}</span>
          </li>)}
        </ul> : <p>没有课程</p>}
      </section>
    })}
  </div>
}

export function ScheduleBackupCard({ actions, scope = 'device' }: { actions: BackupActions; scope?: 'device' | 'account' }) {
  const isAccount = scope === 'account'
  const [info, setInfo] = useState<BackupInfo | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [checking, setChecking] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [code, setCode] = useState('')
  const [showCode, setShowCode] = useState(false)
  const [legacyCode, setLegacyCode] = useState('')
  const [restoreCode, setRestoreCode] = useState('')
  const [advanced, setAdvanced] = useState(false)
  const [preview, setPreview] = useState<PendingRestore | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const lock = useRef(false)
  const codeRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const previewTitle = useRef<HTMLHeadingElement>(null)
  const mounted = useRef(false)
  const readyRef = useRef(actions.ready)
  readyRef.current = actions.ready
  const getInfo = actions.getInfo

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    if (!actions.ready) return
    let canceled = false
    setChecking(true); setLoaded(false); setMessage(''); setError(false)
    getInfo().then((result) => {
      if (!canceled) { setInfo(result); setLoaded(true); setCode(result?.code || '') }
    }).catch(() => {
      if (!canceled) { setError(true); setMessage('暂时无法读取备份状态，请联网后重试') }
    }).finally(() => { if (!canceled) setChecking(false) })
    return () => { canceled = true }
  }, [actions.ready, getInfo, refresh])

  useEffect(() => {
    if (!preview) return
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    if (dialog) dialog.scrollTop = 0
    previewTitle.current?.focus({ preventScroll: true })
  }, [preview])

  const available = actions.ready && loaded && !checking && !busy
  const status = !actions.ready ? '联网同步后可使用' : checking ? '正在读取备份状态…' : !loaded ? '未能读取备份状态' : info ? `最近手动备份：${formatDate(info.backedUpAt)} · ${info.courseCount} 节` : '还没有备份'
  const perform = async (task: () => Promise<void>) => {
    if (lock.current || !actions.ready) return
    lock.current = true; setBusy(true); setMessage(''); setError(false)
    try { await task() }
    catch (reason) { setError(true); setMessage(reason instanceof Error ? reason.message : '操作失败，请重试') }
    finally { lock.current = false; setBusy(false) }
  }

  const create = () => perform(async () => {
    if (info && !window.confirm(isAccount ? '更新备份将用当前课表替换之前的备份。确定继续吗？' : '更新备份将用当前课表替换之前的备份，恢复码保持不变。确定继续吗？')) return
    const result = await actions.create()
    setInfo(result); setLoaded(true); setCode(result.code)
    setMessage(isAccount ? '课表已备份到账号，登录同一邮箱即可恢复。' : info ? '备份已更新，恢复码保持不变。' : '备份成功，恢复码可在此随时查看和复制。')
  })
  const repair = (oldCode?: string) => perform(async () => {
    if (!oldCode && !window.confirm('旧恢复码无法找回。重新生成将使旧码失效，但不会改变备份中的课程。确定继续吗？')) return
    const result = await actions.repairCode(oldCode)
    setInfo(result); setCode(result.code); setLegacyCode(''); setShowCode(false)
    setMessage(oldCode ? '已保存原有恢复码。' : '已生成新的恢复码，原备份课表不变。')
  })
  const viewBackup = (own: boolean) => perform(async () => {
    const result = own ? await actions.readOwn() : await actions.read(restoreCode.trim())
    if (!mounted.current) return
    if (!readyRef.current) throw new Error('云端连接状态已改变，请重新同步后再恢复')
    if (own) setInfo({ backedUpAt: result.backedUpAt, courseCount: result.slots.length })
    // The preview is the exact snapshot the user can subsequently apply.
    // No timetable mutations or second snapshot fetch happen here.
    setPreview({ ...result, source: own ? 'account' : 'code' })
  })
  const returnFromPreview = () => {
    setPreview(null)
    setMessage(''); setError(false)
    if (!isAccount) dialogRef.current?.close()
  }
  const confirmRestore = () => perform(async () => {
    if (!preview || !mounted.current) return
    if (!readyRef.current) throw new Error('云端连接状态已改变，请重新同步后再恢复')
    actions.apply(preview.slots)
    setPreview(null); setRestoreCode('')
    if (!isAccount) dialogRef.current?.close()
    setMessage(isAccount ? '课表已恢复，正在同步账号中的课表。' : '课表已恢复到本机，正在同步云端。')
  })
  const remove = () => perform(async () => {
    if (!window.confirm(isAccount ? '确定删除账号云端备份？所有已登录设备都无法再恢复此备份，原恢复码将失效。当前课表不受影响。' : '确定删除本设备的云端备份？旧恢复码将失效，当前课表不受影响。')) return
    await actions.remove()
    setInfo(null); setLoaded(true); setCode(''); setShowCode(false); setLegacyCode(''); setMessage('备份已删除。')
  })
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setError(false); setMessage('恢复码已复制。') }
    catch { setShowCode(true); requestAnimationFrame(() => { codeRef.current?.focus(); codeRef.current?.select() }); setMessage('请长按或手动复制已选中的恢复码。') }
  }
  const closeDetails = () => {
    setPreview(null)
    if (isAccount) { setAdvanced(false); setShowCode(false); setLegacyCode(''); setRestoreCode('') }
  }

  const codeDetails = <>
    {loaded && !info && !isAccount && <p className="backup-code-hint">首次备份后将生成专属恢复码。{!actions.courseCount && ' 请先导入课表。'}</p>}
    {loaded && code && <div className="backup-code-box">
      <label htmlFor="schedule-recovery-code">我的恢复码</label>
      <div className="backup-input-row backup-code-row">
        <input id="schedule-recovery-code" ref={codeRef} type={showCode ? 'text' : 'password'} value={code} readOnly autoComplete="off" onFocus={(event) => { if (showCode) event.target.select() }} />
        <button type="button" className="backup-action-button backup-code-toggle" onClick={() => setShowCode(value => !value)} aria-label={showCode ? '隐藏恢复码' : '查看恢复码'} aria-pressed={showCode}>{showCode ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        <button type="button" className="backup-action-button" onClick={copy}><Copy size={13} /> 复制</button>
      </div>
      <p>{isAccount ? '恢复码可用于旧版或匿名模式恢复，请勿分享给他人。' : '恢复码已加密保存，当前设备联网后可随时查看。换设备或清除浏览器数据前请先复制保存。'}</p>
    </div>}
    {loaded && info && !code && <div className="backup-code-box">
      <label htmlFor="legacy-recovery-code">我的恢复码</label>
      <p>旧版只保存了恢复码的校验值。如果还保留原码，可粘贴保存；否则可重新生成，备份的课程不会改变。</p>
      <div className="backup-input-row">
        <input id="legacy-recovery-code" value={legacyCode} onChange={event => setLegacyCode(event.target.value)} placeholder="粘贴旧恢复码" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} disabled={!available} />
        <button type="button" className="backup-action-button" disabled={!available || !legacyCode.trim()} onClick={() => repair(legacyCode.trim())}>保存旧码</button>
      </div>
      <button type="button" className="backup-action-button backup-regenerate-button" disabled={!available} onClick={() => repair()}>重新生成恢复码</button>
    </div>}
    <form className="backup-restore-form" onSubmit={(event) => { event.preventDefault(); void viewBackup(false) }}>
      <label htmlFor="schedule-restore-code">{isAccount ? '使用旧恢复码找回课表' : '从备份恢复'}</label>
      {isAccount && <p>如果以前在其他设备匿名备份过，可使用那份恢复码找回课表。</p>}
      <div className="backup-input-row"><input id="schedule-restore-code" value={restoreCode} onChange={event => setRestoreCode(event.target.value)} placeholder="粘贴恢复码" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} disabled={!actions.ready || busy} /><button className="backup-action-button" type="submit" disabled={!actions.ready || !restoreCode.trim() || busy}>查看备份</button></div>
    </form>
  </>
  const feedback = <>
    {message && <p className={error ? 'backup-message error' : 'backup-message'} role={error ? 'alert' : 'status'}>{message}</p>}
    {actions.ready && !checking && !loaded && <button type="button" className="backup-action-button backup-regenerate-button" onClick={() => setRefresh(value => value + 1)}>重试读取备份</button>}
  </>
  const createDisabled = !available || !actions.courseCount || Boolean(info && !code)

  const backupDialog = <AppDialog ref={dialogRef} className={preview ? 'backup-panel backup-preview-panel' : 'backup-panel'} aria-labelledby="backup-panel-title" onClose={closeDetails} onCancel={event => {
    if (lock.current || preview) {
      event.preventDefault()
      if (!lock.current) returnFromPreview()
    }
  }}>
    {preview ? <>
      <header className="backup-panel-header">
        <div><h2 ref={previewTitle} tabIndex={-1} id="backup-panel-title">备份课表预览</h2><p>仅查看备份，不会修改当前课表</p></div>
        <button type="button" className="backup-panel-close" aria-label="关闭备份预览" disabled={busy} onClick={returnFromPreview}><X size={20} /></button>
      </header>
      <BackupPreview snapshot={preview} />
      <footer className="backup-preview-footer">
        <p className="backup-preview-warning">确认恢复后，本机当前课表将被替换{isAccount ? '，其他已登录设备也会同步更新' : ''}。日期提醒及通知设置不受影响。</p>
        {!actions.ready && <p className="backup-preview-warning" role="status">请先恢复云端连接，再确认恢复。</p>}
        {error && message && <p className="backup-preview-warning" role="alert">{message}</p>}
        <div className="backup-panel-actions">
          <button type="button" className="backup-action-button" disabled={busy} onClick={returnFromPreview}>返回</button>
          <button type="button" className="backup-action-button backup-primary" disabled={busy || !actions.ready} onClick={() => void confirmRestore()}>确认恢复此备份</button>
        </div>
      </footer>
    </> : isAccount ? <>
      <header className="backup-panel-header">
        <div><h2 id="backup-panel-title" tabIndex={-1} autoFocus>课表备份与恢复</h2><p>备份跟随邮箱账号，换设备也能找回</p></div>
        <button type="button" className="backup-panel-close" aria-label="关闭备份与恢复" disabled={busy} onClick={() => dialogRef.current?.close()}><X size={20} /></button>
      </header>
      <div className="schedule-backup-details">
        <div className="backup-snapshot">
          <span className="setting-icon blue"><Archive /></span>
          <div><h3>{info && loaded ? `账号手动备份 · ${info.courseCount} 节课程` : loaded ? '还没有账号备份' : '账号备份'}</h3><p>{status}</p></div>
        </div>
        <p>备份保留课程名称、星期、节次及上下课时间。即使清空当前课表，仍可恢复已保存的备份。</p>
        <div className="backup-panel-actions">
          <button type="button" className="backup-action-button" disabled={createDisabled} onClick={create}>{info ? '更新备份' : '备份当前课表'}</button>
          <button type="button" className="backup-action-button backup-primary" disabled={!available || !info} onClick={() => void viewBackup(true)}><History size={16} /> 查看并恢复备份</button>
        </div>
        {loaded && !info && <p className="backup-code-hint">{actions.courseCount ? '首次手动备份后即可通过账号查看和恢复，无需记住恢复码。' : '导入课表后即可创建备份。已有旧恢复码？可在下方找回历史课表。'}</p>}
        {loaded && info && !code && <p className="backup-code-hint">可查看并恢复此账号备份。如需更新备份，请先在下方维护旧恢复码。</p>}
        {feedback}
        <button type="button" className="backup-advanced-trigger" aria-expanded={advanced} aria-controls="backup-advanced-content" onClick={() => { setAdvanced(value => !value); setShowCode(false) }}>
          <span>恢复码与高级选项</span><ChevronDown size={17} aria-hidden="true" className={advanced ? 'expanded' : ''} />
        </button>
        {advanced && <div id="backup-advanced-content" className="backup-advanced-content">
          {codeDetails}
          {loaded && info && <button type="button" className="backup-delete-button" disabled={!available} onClick={remove}>删除账号备份</button>}
        </div>}
      </div>
    </> : null}
  </AppDialog>

  if (isAccount) return <>
    <article className="settings-card schedule-backup-card">
      <button type="button" className="setting-row backup-panel-trigger" aria-haspopup="dialog" onClick={() => { setRefresh(value => value + 1); dialogRef.current?.showModal(); dialogRef.current?.querySelector<HTMLElement>('#backup-panel-title')?.focus({ preventScroll: true }) }}>
        <span className="setting-icon schedule-backup-icon"><CalendarDays /></span>
        <div><h3>课表备份与恢复</h3><p>{status}</p></div>
        <ChevronRight aria-hidden="true" />
      </button>
    </article>
    {backupDialog}
  </>

  return <><article className="settings-card schedule-backup-card">
    <div className="setting-row">
      <span className="setting-icon schedule-backup-icon"><CalendarDays /></span>
      <div><h3>课表备份与恢复</h3><p>{status}</p></div>
      <button type="button" className="backup-action-button" disabled={createDisabled} onClick={create}>{busy ? '处理中…' : info ? '更新备份' : '备份课表'}</button>
    </div>
    <div className="schedule-backup-details">
      <p>保存课程名称、星期、节次及上下课时间。更新备份不会更换恢复码，清空当前课表不会删除备份。</p>
      <p>也可在上方登录邮箱账号，让课表在不同设备间自动同步。</p>
      {codeDetails}
      {loaded && info && <button type="button" className="backup-delete-button" disabled={!available} onClick={remove}>删除本设备的备份</button>}
      {feedback}
    </div>
  </article>{backupDialog}</>
}
