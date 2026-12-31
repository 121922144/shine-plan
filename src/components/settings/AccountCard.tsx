'use client'
import { useEffect, useState } from 'react'
import { Mail, UserRound, LogOut } from 'lucide-react'
import { authClient, type AccountSync } from '../../features/accountSync'

function otpSendError(cause: unknown) {
  const detail = cause && typeof cause === 'object' ? cause as { status?: number | string; statusCode?: number | string; message?: string } : undefined
  const status = Number(detail?.status ?? detail?.statusCode)
  const message = detail?.message || (typeof cause === 'string' ? cause : '')
  if (status === 503 || /\b503\b|账号登录尚未配置/.test(message)) return new Error('邮箱登录服务暂不可用，请稍后重试。')
  if (status === 429 || /\b429\b/.test(message)) return new Error('验证码请求过于频繁，请稍后再试。')
  return new Error('验证码发送失败，请检查邮箱或稍后重试。')
}

export function AccountCard({ account, courseCount }: { account: AccountSync; courseCount: number }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [otp, setOtp] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!cooldown) return
    const timer = window.setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])
  const normalizedEmail = email.trim().toLowerCase()
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true); setNotice(''); setError(false)
    try { await action() } catch (e) { setError(true); setNotice(e instanceof Error ? e.message : '操作失败，请稍后重试') }
    finally { setBusy(false) }
  }
  const send = () => run(async () => {
    if (!validEmail) throw new Error('请输入有效邮箱地址')
    const result = await authClient.emailOtp.sendVerificationOtp({ email: normalizedEmail, type: 'sign-in' }).catch((cause: unknown) => { throw otpSendError(cause) })
    if (result.error) throw otpSendError(result.error)
    setSentTo(normalizedEmail); setOtp(''); setCooldown(60); setNotice('验证码已发送，请查收邮件（也请检查垃圾邮件）。')
  })
  const login = () => run(async () => {
    if (sentTo !== normalizedEmail) throw new Error('请先为当前邮箱获取验证码')
    if (!/^\d{6}$/.test(otp)) throw new Error('请输入6位数字验证码')
    const { error } = await authClient.signIn.emailOtp({ email: normalizedEmail, otp })
    if (error) throw new Error('验证码错误或已过期，请重新输入或获取')
    setOpen(false); setOtp(''); setSentTo(''); setNotice(''); setEmail(''); setCooldown(0)
  })
  const logout = () => run(async () => { await account.signOut(); setOpen(false) })

  return <article className="settings-card account-card">
    <div className="setting-row">
      <span className="setting-icon blue">{account.user ? <UserRound /> : <Mail />}</span>
      <div className="account-heading"><h3>{account.user ? '我的账号' : '账号与同步'}</h3><p>{account.user ? account.user.email : account.loading ? '正在检查登录状态…' : '邮箱登录，跨设备同步课表'}</p></div>
      {!account.user && <button type="button" className="account-action-button account-login-trigger" data-action="open-email-login" aria-expanded={open} aria-controls="account-email-login" disabled={account.loading} onClick={event => { event.stopPropagation(); setOpen(value => !value) }}>{open ? '收起' : '邮箱登录'}</button>}
      {account.user && <button type="button" className="account-action-button account-logout" onClick={logout} disabled={busy || account.status === 'loading'}><LogOut size={14} /> 退出</button>}
    </div>
    {!account.user && open && <form id="account-email-login" className="account-form" onSubmit={event => { event.preventDefault(); void login() }}>
      <p>无需密码，首次验证邮箱即创建账号。也可以不登录，继续使用匿名保存。</p>
      <label htmlFor="account-email">邮箱地址</label>
      <input id="account-email" type="email" autoComplete="email" inputMode="email" placeholder="请输入邮箱地址" maxLength={254} value={email} disabled={busy} onChange={e => setEmail(e.target.value)} required />
      <label htmlFor="account-otp">验证码</label>
      <div className="backup-input-row">
        <input id="account-otp" inputMode="numeric" autoComplete="one-time-code" placeholder="6位数字验证码" value={otp} maxLength={6} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} required disabled={busy} />
        <button type="button" className="account-action-button" disabled={busy || !validEmail || cooldown > 0} onClick={event => { event.stopPropagation(); void send() }}>{cooldown > 0 ? cooldown + '秒后重发' : '获取验证码'}</button>
      </div>
      <button type="submit" className="account-primary" disabled={busy || !validEmail || sentTo !== normalizedEmail || otp.length !== 6}>{busy ? '请稍候…' : '登录 / 注册'}</button>
    </form>}
    {account.user && <div className="account-form account-status">
      <p role="status"><span className={account.connected ? 'settings-sync-dot online' : 'settings-sync-dot'} />{account.message || '正在连接账号…'}</p>
      {account.status === 'conflict' && account.remote && <>
        <div className="account-conflict"><span>本机：{courseCount} 节课程</span><span>账号：{account.remote.slots === null ? '尚未绑定课表' : account.remote.slots.length + ' 节课程'}</span></div>
        <button className="account-primary" type="button" onClick={() => { if (account.remote?.slots === null || window.confirm('确定以本机课表更新账号课表？其他已登录设备也会同步。')) void account.choose(true) }}>使用本机课表</button>
        {account.remote.slots !== null && <button className="account-action-button account-secondary" type="button" onClick={() => { if (window.confirm('确定使用账号课表？将替换本机当前课表。')) void account.choose(false) }}>使用账号课表</button>}
      </>}
      {account.status === 'error' && <button type="button" className="account-action-button account-secondary" onClick={account.retry}>重试同步</button>}
      {account.connected && <p>在其他设备登录同一邮箱即可同步课表和查看账号备份。提醒开关仍按设备设置。原匿名备份保持不变，退出登录后仍可在原设备查看。</p>}
    </div>}
    {notice && <p className={'account-notice' + (error ? ' error' : '')} role={error ? 'alert' : 'status'}>{notice}</p>}
  </article>
}
