'use client'
import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Copy, LayoutGrid, X } from 'lucide-react'
import { AppDialog } from '../components/common/AppDialog'

type Status = { active: boolean; expiresAt: number | null }
export function WidgetSetupCard({ account }: { account: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const lock = useRef(false)
  const codeRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status | null>(null)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  async function call(method: string) {
    const response = await fetch('/api/account/widget', { method, credentials: 'same-origin', cache: 'no-store' })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || '暂时无法连接小组件服务，请稍后重试')
    return data
  }
  useEffect(() => {
    if (!open || !account) return
    let cancelled = false
    setStatus(null)
    call('GET').then(data => { if (!cancelled) setStatus(data) }).catch(error => {
      if (!cancelled) { setFailed(true); setMessage(error.message) }
    })
    return () => { cancelled = true }
  }, [open, account])
  const run = async (method: 'POST' | 'DELETE') => {
    if (lock.current || !account) return
    if (method === 'POST' && status?.active && !window.confirm('重新生成会使之前的连接码失效，是否继续？')) return
    if (method === 'DELETE' && !window.confirm('停止所有使用当前连接码的小组件访问？')) return
    lock.current = true; setBusy(true); setCode(''); setMessage(''); setFailed(false)
    try {
      const data = await call(method)
      setStatus({ active: method === 'POST', expiresAt: data.expiresAt })
      if (method === 'POST') setCode(JSON.stringify({ origin: window.location.origin, token: data.token }))
      else setMessage('已停用连接码')
    } catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : '操作失败') }
    finally { lock.current = false; setBusy(false) }
  }
  const close = () => { if (!lock.current) dialog.current?.close() }
  return <>
    <article className="settings-card schedule-backup-card">
      <button type="button" className="setting-row backup-panel-trigger" aria-haspopup="dialog" onClick={() => {
        setMessage(''); setFailed(false); setCode(''); setOpen(true); dialog.current?.showModal()
      }}>
        <span className="setting-icon yellow"><LayoutGrid /></span>
        <div><h3>桌面课表小组件</h3><p>在 iPhone 桌面查看今日课表</p></div><ChevronRight aria-hidden="true" />
      </button>
    </article>
    <AppDialog ref={dialog} className="backup-panel" aria-labelledby="widget-setup-title" onClose={() => { setOpen(false); setCode(''); setMessage('') }} onCancel={e => { if (busy) e.preventDefault() }}>
      <header className="backup-panel-header">
        <div><h2 id="widget-setup-title">桌面课表小组件</h2><p>小号 · 双列 · 上课与放学时间</p></div>
        <button type="button" className="backup-panel-close" aria-label="关闭" disabled={busy} onClick={close}><X size={20} /></button>
      </header>
      <div className="schedule-backup-details widget-setup-details">
        <ol>
          <li>从 App Store 安装 <a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noreferrer">Scriptable</a>。</li>
          <li><a href="/widgets/shine-timetable.js" download="闪闪课表.js">下载小组件脚本</a>，保存到「文件」中的 Scriptable 文件夹，或将脚本内容复制到新建脚本。</li>
          <li>生成并复制连接码，在 Scriptable 中运行脚本，选择「连接课表」，粘贴连接码。</li>
          <li>长按 iPhone 桌面，添加 Scriptable 小号组件，编辑组件并选择「闪闪课表」脚本。</li>
        </ol>
        <p>需登录并同步账号课表。连接码仅能读取每日课程与时间，有效期 180 天；请勿分享。重新生成或停用会使旧码失效。</p>
        {account ? <>
          <p role="status">{status ? status.active ? '已启用 · 有效至 ' + new Date(status.expiresAt!).toLocaleDateString('zh-CN') : '未启用' : '正在读取连接状态…'}</p>
          <div className="backup-panel-actions">
            <button className="backup-action-button backup-primary" type="button" disabled={busy || !status} onClick={() => void run('POST')}>{busy ? '处理中…' : status?.active ? '重新生成连接码' : '生成连接码'}</button>
            {status?.active && <button className="backup-action-button" type="button" disabled={busy} onClick={() => void run('DELETE')}>停用连接码</button>}
          </div>
          {code && <div className="widget-code">
            <label htmlFor="widget-connect-code">连接码仅显示一次</label>
            <input id="widget-connect-code" ref={codeRef} value={code} readOnly onFocus={e => e.target.select()} autoComplete="off" spellCheck={false} />
            <button type="button" className="backup-action-button" onClick={async () => {
              try { await navigator.clipboard.writeText(code); setFailed(false); setMessage('连接码已复制') }
              catch { codeRef.current?.focus(); codeRef.current?.select(); setFailed(false); setMessage('请长按输入框手动复制') }
            }}><Copy size={16} /> 复制连接码</button>
          </div>}
        </> : <p>请先在设置页登录邮箱账号并同步课表。</p>}
        {message && <p role={failed ? 'alert' : 'status'} className={failed ? 'backup-preview-warning' : 'backup-code-hint'}>{message}</p>}
        <p>系统决定实际刷新频率，不能保证实时更新。测试站若有访问保护，Scriptable 无法直接读取，需要正式版开放该功能后使用。</p>
      </div>
    </AppDialog>
  </>
}
