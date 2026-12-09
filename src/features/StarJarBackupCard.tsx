'use client'
import { AppDialog } from '../components/common/AppDialog'
import { useEffect, useRef, useState } from 'react'
import { Archive, ChevronRight, Cloud, History, X } from 'lucide-react'
import type { StarJarStore, StarJarBackupPreview } from './useStarJars'
import { jarArtLevel, type StarJarState } from './starJarState'

const describe = (state: StarJarState) => state.jars.length + ' 个星星罐 · ' + state.records.length + ' 条记录'
const formatDate = (time: number) => new Date(time).toLocaleString('zh-CN', { hour12: false })
function BackupPreview({ snapshot }: { snapshot: StarJarBackupPreview }) {
  const [limit, setLimit] = useState(30)
  const { state } = snapshot
  return <div className="backup-preview-scroll">
    <div className="backup-preview-meta"><span>邮箱账号 · 手动备份</span><strong>{formatDate(snapshot.backedUpAt)}</strong><span>{describe(state)}</span></div>
    {state.jars.length === 0 && <p className="star-backup-empty">此备份没有星星罐。</p>}
    {state.jars.map(jar => <section className="backup-preview-day star-backup-preview-jar" key={jar.id}>
      <img src={'/assets/star-jars/star-jar-' + jarArtLevel(jar) + '.webp'} alt="" loading="lazy" />
      <div><h3>{jar.name}</h3><strong>{jar.points} / {jar.target} 颗</strong><progress max={jar.target} value={Math.min(jar.points, jar.target)} aria-label="收集进度" /><p>集满奖励：{jar.reward}</p></div>
    </section>)}
    <section className="backup-preview-day star-backup-records">
      <h3>收集与兑换记录<span>{state.records.length} 条</span></h3>
      {state.records.length === 0 ? <p>暂无记录</p> : <ul>{state.records.slice(0, limit).map(record => <li key={record.id}>
        <div><strong>{record.jarName} · {record.kind === 'earn' ? '获得星星' : record.kind === 'redeem' ? '兑换奖励' : '扣除调整'}</strong><p>{formatDate(record.time)}{record.note ? ' · ' + record.note : ''}</p></div>
        <span className="backup-preview-time">{record.delta > 0 ? '+' : ''}{record.delta} 颗</span>
      </li>)}</ul>}
      {state.records.length > limit && <button className="backup-action-button star-backup-more" type="button" onClick={() => setLimit(n => n + 30)}>查看更多记录</button>}
    </section>
  </div>
}
export function StarJarBackupCard({ store, account }: { store: StarJarStore; account: boolean }) {
  const [preview, setPreview] = useState<StarJarBackupPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failed, setFailed] = useState(false)
  const lock = useRef(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (dialogRef.current?.open) titleRef.current?.focus({ preventScroll: true }) }, [preview])
  const returnFromPreview = () => { setPreview(null); setFeedback(''); setFailed(false) }
  const run = async (action: () => Promise<void>, success: string) => {
    if (lock.current) return
    lock.current = true; setBusy(true); setFeedback(''); setFailed(false)
    try { await action(); setFeedback(success) }
    catch (error) { setFailed(true); setFeedback(error instanceof Error ? error.message : '操作失败，请重试') }
    finally { lock.current = false; setBusy(false) }
  }
  const synced = store.ready && store.syncStatus === 'synced'
  const backedUpAt = store.remote?.backedUpAt
  const confirm = (notice: string, action: () => Promise<void>, success: string) => {
    if (window.confirm(notice)) void run(action, success)
  }
  const syncLabel = account ? store.error || store.syncMessage || '正在读取账号…' : '登录邮箱后可跨设备同步'
  const backupLabel = backedUpAt ? '最近手动备份：' + new Date(backedUpAt).toLocaleString('zh-CN', { hour12: false }) : '还没有手动备份'
  return <>
    <article className="settings-card schedule-backup-card">
      <button type="button" className="setting-row backup-panel-trigger" aria-haspopup="dialog" onClick={() => {
        setFeedback(''); setFailed(false); dialogRef.current?.showModal(); titleRef.current?.focus({ preventScroll: true })
      }}>
        <span className="setting-icon blue"><Cloud /></span>
        <div><h3>星星罐备份与同步</h3><p role="status">{syncLabel}</p></div>
        <ChevronRight aria-hidden="true" />
      </button>
    </article>
    <AppDialog ref={dialogRef} className={preview ? 'backup-panel backup-preview-panel' : 'backup-panel'} aria-labelledby="star-backup-panel-title" onClose={returnFromPreview} onCancel={event => { if (lock.current || preview) { event.preventDefault(); if (!lock.current) returnFromPreview() } }}>
      {preview ? <>
        <header className="backup-panel-header">
          <div><h2 ref={titleRef} id="star-backup-panel-title" tabIndex={-1}>星星罐备份预览</h2><p>仅查看备份，不会修改当前星星罐</p></div>
          <button type="button" className="backup-panel-close" aria-label="关闭备份预览" disabled={busy} onClick={returnFromPreview}><X size={20} /></button>
        </header>
        <BackupPreview key={preview.backedUpAt} snapshot={preview} />
        <footer className="backup-preview-footer">
          <p className="backup-preview-warning">确认恢复后，当前星星罐及记录将被替换，其他设备也会同步更新。恢复前会保留本机副本，课表不受影响。</p>
          {(!synced || store.remote?.backedUpAt !== preview.backedUpAt || store.remote?.revision !== preview.revision) && <p className="backup-preview-warning" role="status">同步状态或数据已变化，请返回后重新查看备份。</p>}
          {feedback && failed && <p className="backup-preview-warning" role="alert">{feedback}</p>}
          <div className="backup-panel-actions">
            <button type="button" className="backup-action-button" disabled={busy} onClick={returnFromPreview}>返回</button>
            <button type="button" className="backup-action-button backup-primary" disabled={busy || !synced || store.remote?.backedUpAt !== preview.backedUpAt || store.remote?.revision !== preview.revision} onClick={() => void run(async () => { await store.restore(preview); setPreview(null) }, '已恢复手动备份，请查看同步状态。')}>确认恢复此备份</button>
          </div>
        </footer>
      </> : <>
      <header className="backup-panel-header">
        <div><h2 ref={titleRef} id="star-backup-panel-title" tabIndex={-1} autoFocus>星星罐备份与同步</h2><p>备份跟随邮箱账号，换设备也能找回</p></div>
        <button type="button" className="backup-panel-close" aria-label="关闭星星罐备份与同步" disabled={busy} onClick={() => dialogRef.current?.close()}><X size={20} /></button>
      </header>
      <div className="schedule-backup-details">
        <div className="backup-snapshot">
          <span className="setting-icon blue"><Archive /></span>
          <div><h3>{account ? syncLabel : '本机星星罐'}</h3><p>{describe(store.state)}</p>{account && <p>{backupLabel}</p>}</div>
        </div>
        <p>同步包含星星罐、目标、奖励和全部收集与兑换记录。{account ? '自动同步不会覆盖手动备份。' : '登录邮箱后可在不同设备间同步和备份。'}</p>
      {account && <>
        {store.syncStatus === 'conflict' && <div className="backup-code-box">
          <p>本机：{describe(store.state)}</p>
          <p>云端：{store.remote?.state ? describe(store.remote.state) : '没有数据'}</p>
          <p>请选择一份数据作为账号当前数据。不会自动合并，以免重复计入星星。</p>
          <div className="backup-panel-actions">
            <button type="button" className="backup-action-button" disabled={busy} onClick={() => confirm('确定用本机星星罐替换云端当前数据？其他设备将同步更新，原手动备份不受影响。', () => store.choose(true), '已提交本机数据，请查看同步状态。')}>保留本机</button>
            <button type="button" className="backup-action-button backup-primary" disabled={busy || !store.remote?.state} onClick={() => confirm('确定使用云端数据？当前本机数据会保留为本机恢复副本。', () => store.choose(false), '已提交云端选择，请查看同步状态。')}>使用云端</button>
          </div>
        </div>}
        {!synced && <button type="button" className="backup-action-button backup-regenerate-button" disabled={busy || !store.ready} onClick={() => { try { store.retry() } catch (e) { setFailed(true); setFeedback(e instanceof Error ? e.message : '请重新登录') } }}>重新同步</button>}
        <div className="backup-panel-actions">
          <button type="button" className="backup-action-button" disabled={!synced || busy} onClick={() => backedUpAt ? confirm('用当前星星罐更新手动备份？之前的手动备份将被替换。', store.backup, '星星罐手动备份成功。') : void run(store.backup, '星星罐手动备份成功。')}>{backedUpAt ? '更新备份' : '备份星星罐'}</button>
          <button type="button" className="backup-action-button backup-primary" disabled={!backedUpAt || busy} onClick={() => void run(async () => { setPreview(await store.readBackup()) }, '')}><History size={16} /> 查看并恢复备份</button>
        </div>
        {store.canImport && <button type="button" className="backup-action-button" disabled={!synced || busy} onClick={() => confirm('将本机未登录时的星星罐复制到当前空账号？匿名原数据仍保留。', store.importDevice, '已复制本机数据，正在同步。')}>导入本机匿名星星罐</button>}
        {store.canRecover && <button type="button" className="backup-action-button" disabled={busy || !store.ready} onClick={() => confirm('使用上一次操作前保存的本机恢复副本？当前本机数据将保存为新的恢复副本，并重新同步。', store.recover, '已读取本机恢复副本，请查看同步状态。')}>找回本机恢复副本</button>}
      </>}
      {feedback && <p className={failed ? 'backup-message error' : 'backup-message'} role={failed ? 'alert' : 'status'}>{feedback}</p>}
      </div>
      </>}
    </AppDialog>
  </>
}
