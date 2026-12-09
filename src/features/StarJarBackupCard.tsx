'use client'
import { useRef, useState } from 'react'
import { Cloud } from 'lucide-react'
import type { StarJarStore } from './useStarJars'
import type { StarJarState } from './starJarState'

const describe = (state: StarJarState) => state.jars.length + ' 个星星罐 · ' + state.records.length + ' 条记录'
export function StarJarBackupCard({ store, account }: { store: StarJarStore; account: boolean }) {
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failed, setFailed] = useState(false)
  const lock = useRef(false)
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
  return <article className="settings-card schedule-backup-card">
    <div className="setting-row"><span className="setting-icon blue"><Cloud /></span><div><h3>星星罐备份与同步</h3><p role="status">{account ? store.error || store.syncMessage || '正在读取账号…' : '登录邮箱后可跨设备同步'}</p></div></div>
    <div className="schedule-backup-details">
      <p>{describe(store.state)}。同步包含星星罐、目标、奖励和全部收集与兑换记录。</p>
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
        <p>{backedUpAt ? '最近手动备份：' + new Date(backedUpAt).toLocaleString('zh-CN', { hour12: false }) : '还没有手动备份'}。自动同步不会覆盖手动备份。</p>
        <div className="backup-panel-actions">
          <button type="button" className="backup-action-button" disabled={!synced || busy} onClick={() => backedUpAt ? confirm('用当前星星罐更新手动备份？之前的手动备份将被替换。', store.backup, '星星罐手动备份成功。') : void run(store.backup, '星星罐手动备份成功。')}>{backedUpAt ? '更新备份' : '备份星星罐'}</button>
          <button type="button" className="backup-action-button backup-primary" disabled={!synced || !backedUpAt || busy} onClick={() => confirm('恢复将替换账号当前星星罐与记录，其他设备也会同步更新。当前数据会保留为本机恢复副本。确定恢复？', store.restore, '已恢复手动备份，请查看同步状态。')}>恢复备份</button>
        </div>
        {store.canImport && <button type="button" className="backup-action-button" disabled={!synced || busy} onClick={() => confirm('将本机未登录时的星星罐复制到当前空账号？匿名原数据仍保留。', store.importDevice, '已复制本机数据，正在同步。')}>导入本机匿名星星罐</button>}
        {store.canRecover && <button type="button" className="backup-action-button" disabled={busy || !store.ready} onClick={() => confirm('使用上一次操作前保存的本机恢复副本？当前本机数据将保存为新的恢复副本，并重新同步。', store.recover, '已读取本机恢复副本，请查看同步状态。')}>找回本机恢复副本</button>}
      </>}
      {feedback && <p className={failed ? 'backup-message error' : 'backup-message'} role={failed ? 'alert' : 'status'}>{feedback}</p>}
    </div>
  </article>
}
