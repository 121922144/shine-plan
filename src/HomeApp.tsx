'use client'

import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CalendarDays, Camera, Check, Headphones, Home, Settings, Sparkles } from 'lucide-react'
import { HomeHero } from './components/home/HomeHero'
import { SettingsSkeleton } from './components/settings/SettingsSkeleton'
import { ListeningBanner } from './features/listening/ListeningBanner'
import { AccountCard } from './components/settings/AccountCard'
import { useAccountSchedule } from './features/accountSync'
import { DailyGoalsCard } from './components/home/DailyGoalsCard'
import { HomeCourseCard } from './components/home/HomeCourseCard'
import { resolveCourseIcon } from './features/home/courseIconMap'
import { StarRewardBanner } from './components/home/StarRewardBanner'
import { useStarJars } from './features/useStarJars'
import { StarJarSkeleton } from './components/star-jars/StarTreehouseShell'
import { earnedToday, localDay } from './features/starJarState'
import { courseStatusAt } from './coursePresentation'
import { useCourseClock } from './useCourseClock'
import type { BackupInfo, BackupResult, RestoreResult } from './features/ScheduleBackupCard'
import { defaultHomeDay, homeTarget, type DateNote, type HomeDay, type ReminderSettings, type Slot } from './domain'

const loadDeferredViews = () => import('./features/DeferredViews')
const SchedulePage = lazy(() => loadDeferredViews().then((module) => ({ default: module.SchedulePage })))
const SettingsPage = lazy(() => loadDeferredViews().then((module) => ({ default: module.SettingsPage })))
const StarJarPage = lazy(() => import('./features/StarJarPage'))
const ListeningPage = lazy(() => import('./features/listening/ListeningPage'))
const ImportSheet = lazy(() => import('./features/ImportSheet').then((module) => ({ default: module.ImportSheet })))

type Tab = 'home' | 'schedule' | 'english' | 'settings'
type CloudState = { hasState: boolean; slots: Slot[]; notes: DateNote[]; reminder: ReminderSettings; timezone: string; updatedAt: number }

const STORAGE = { slots: 'bag-plan.slots', notes: 'bag-plan.notes', reminder: 'bag-plan.reminder', pendingImport: 'bag-plan.pending-import' }
const DEVICE_TOKEN_KEY = 'bag-plan.device-token'
const BACKUP_CODE_KEY = 'bag-plan.backup-code'
const DEFAULT_REMINDER: ReminderSettings = { enabled: false, time: '20:00', lastSent: '' }
// Vercel hosts the API in this same deployment; never forward to the old Sites backend.
const API_BASE_URL = import.meta.env.MODE === 'vercel'
  ? ''
  : (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
let deviceTokenPromise: Promise<string> | null = null

async function ensureDeviceToken() {
  const existing = localStorage.getItem(DEVICE_TOKEN_KEY) || ''
  if (existing) return existing
  if (!deviceTokenPromise) {
    deviceTokenPromise = apiRequest<{ token: string }>('/api/device', '', { method: 'POST' })
      .then(({ token }) => {
        if (!token || typeof token !== 'string') throw new Error('云端设备接口返回异常，请检查 API 后端')
        localStorage.setItem(DEVICE_TOKEN_KEY, token)
        return token
      })
      .finally(() => {
        deviceTokenPromise = null
      })
  }
  return deviceTokenPromise
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) as T : fallback
  } catch {
    return fallback
  }
}

async function apiRequest<T>(path: string, token = '', init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (token) headers.set('authorization', `Bearer ${token}`)
  if (init.body) headers.set('content-type', 'application/json')
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers })
  const isJson = response.headers.get('content-type')?.includes('application/json')
  const data = isJson ? await response.json().catch(() => ({})) as T & { error?: string } : ({} as T & { error?: string })
  if (!response.ok) {
    const explanation = response.status === 404
      ? '云端接口不存在，请检查独立 API 地址和部署'
      : response.status >= 500
        ? '云端接口异常，请检查后端服务及数据库配置'
        : `云端请求失败（${response.status}）`
    throw new Error(data.error || explanation)
  }
  if (!isJson) throw new Error('云端接口未正确连接，返回的不是接口数据')
  return data
}

// Preserve write order across auto-sync, import and recovery, even if an earlier request is slow.
let stateWriteQueue: Promise<unknown> = Promise.resolve()
function saveCloudState(token: string, body: string) {
  const write = stateWriteQueue.then(() => apiRequest('/api/state', token, { method: 'PUT', body }))
  stateWriteQueue = write.catch(() => undefined)
  return write
}

function matchesSavedClassTimes(expected: Slot[], received: Slot[]) {
  if (expected.length !== received.length) return false
  const saved = new Map(received.map((slot) => [`${slot.day}:${slot.period}`, slot]))
  return expected.every((slot) => {
    const actual = saved.get(`${slot.day}:${slot.period}`)
    return actual?.name === slot.name &&
      (actual?.startTime || '') === (slot.startTime || '') &&
      (actual?.endTime || '') === (slot.endTime || '')
  })
}

function urlBase64ToArrayBuffer(value: string) {
  const padding = '='.repeat((4 - value.length % 4) % 4)
  const base64 = (value + padding).replaceAll('-', '+').replaceAll('_', '/')
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0)).buffer
}

function HomeSkeleton() {
  return <div className="home-skeleton shine-home-skeleton" aria-label="正在读取课程"><HomeHero loading /><div className="skeleton-task" /><div className="skeleton-section"><div /><div /><div /></div></div>
}

function PanelSkeleton() {
  return <div className="panel-skeleton" aria-label="正在打开"><div /><div /><div /><div /></div>
}

function ScheduleSkeleton() {
  return <section className="schedule-page schedule-skeleton" aria-label="正在打开课表" aria-busy="true">
    <section className="schedule-banner">
      <img className="schedule-banner-art" src="/assets/banners/schedule-banner.png" alt="" />
      <div className="schedule-banner-copy"><h1>我的课表</h1></div>
    </section>
    <div className="schedule-content" aria-hidden="true">
      <div className="schedule-date-card schedule-skeleton-calendar">
        <div className="schedule-skeleton-month"><span /><i /><span /></div>
        <div className="schedule-skeleton-week">{Array.from({ length: 7 }, (_, index) => <div key={index}><i /><b /></div>)}</div>
      </div>
      <div className="schedule-skeleton-heading"><div><i /><i /></div><span /></div>
      <div className="schedule-course-list">{Array.from({ length: 3 }, (_, index) => <div className="schedule-course-card schedule-skeleton-course" key={index}><span className="schedule-skeleton-badge" /><span className="schedule-skeleton-icon" /><span className="schedule-skeleton-lines"><i /><i /></span><span className="schedule-skeleton-status" /></div>)}</div>
    </div>
  </section>
}

function ListeningSkeleton() {
  return <section className="schedule-page schedule-skeleton" aria-label="正在打开英语学习" aria-busy="true">
    <ListeningBanner />
    <div className="listening-loading-content" aria-hidden="true">
      <div className="listening-loading-switch"><span><i /></span><span><i /></span></div>
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} className="listening-loading-card schedule-skeleton-course"><span className="schedule-skeleton-badge" /><span className="schedule-skeleton-icon" /><span className="schedule-skeleton-lines"><i /><i /></span></div>
      ))}
    </div>
  </section>
}

function NavButton({ active, label, icon, onClick }: { active: boolean; label: string; icon: React.ReactNode; onClick: () => void }) {
  return <button className={active ? 'nav-button active' : 'nav-button'} onClick={onClick}>{icon}<span>{label}</span></button>
}

function SmartHome({ allSlots, selectedDay, onSelectedDay, onImport, onOpenStarJars, todayStars, starJarsReady }: {
  allSlots: Slot[]
  selectedDay: HomeDay
  onSelectedDay: (day: HomeDay) => void
  onImport: () => void
  onOpenStarJars: () => void
  starJarsReady: boolean
  todayStars: number
}) {
  const now = useCourseClock()
  const target = homeTarget(now, selectedDay)
  const slots = allSlots.filter((slot) => slot.day === target.weekday).sort((a, b) => a.period - b.period)

  return (
    <section className="home-page shine-home">
      <HomeHero />
      <div className="shine-home-content">
        <DailyGoalsCard todayStars={starJarsReady ? todayStars : null} onOpen={onOpenStarJars} />

        <div className="shine-section-title">
          <h2>{selectedDay === 'today' ? '今日课程' : '明日课程'}</h2>
          {allSlots.length > 0 && <div className="shine-course-tools">
            <span className="shine-course-date">{target.date.getMonth() + 1}月{target.date.getDate()}日 · {target.weekdayLabel}</span>
            <div className="shine-day-switch" aria-label="选择查看日期">
              <button type="button" aria-pressed={selectedDay === 'today'} onClick={() => onSelectedDay('today')}>今天</button>
              <button type="button" aria-pressed={selectedDay === 'tomorrow'} onClick={() => onSelectedDay('tomorrow')}>明天</button>
            </div>
          </div>}
        </div>
        {slots.length === 0 ? (allSlots.length > 0 ? <div className="shine-no-course"><span className="shine-no-course-art"><img src="/course-icons/no-course.png" alt="" /></span><h3>{target.label}没有课程</h3><p>可以打开课表查看和调整安排</p></div> : (
          <article className="shine-course-empty">
            <span className="shine-course-empty-icon" aria-hidden="true"><CalendarDays size={22} /></span>
            <h3>从一张课程表开始</h3>
            <p>上传图片即可自动识别，也可以逐节校对修改</p>
            <button type="button" onClick={onImport}><Camera size={17} />上传课程表</button>
            <span className="shine-course-empty-privacy"><Sparkles size={13} />图片只在你的设备上识别，不会上传保存</span>
          </article>
        )) : (
          <><ul className="shine-course-list schedule-course-list">{slots.map((slot) => <HomeCourseCard key={slot.id} slot={slot} iconSrc={resolveCourseIcon(slot.name)} status={courseStatusAt(slot, target.date, now)} />)}</ul><p className="shine-course-caption">按上课顺序 · 共 {slots.length} 节课<span>时间可在课表页修改</span></p></>
        )}

        <StarRewardBanner todayStars={todayStars} />
      </div>
    </section>
  )
}

export default function HomeApp() {
  const pageContentRef = useRef<HTMLDivElement>(null)
  const [booted, setBooted] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [listeningVisited, setListeningVisited] = useState(false)
  const [listeningResultAccount, setListeningResultAccount] = useState<string | null>(null)
  const [listeningPracticeAccount, setListeningPracticeAccount] = useState<string | null>(null)
  const listeningScroll = useRef<{ accountId: string; top: number } | null>(null)
  const [starOpen, setStarOpen] = useState(false)
  const [selectedDay, setSelectedDay] = useState<HomeDay>('today')
  const [slots, setSlots] = useState<Slot[]>([])
  const [notes, setNotes] = useState<DateNote[]>([])
  const [reminder, setReminder] = useState<ReminderSettings>(DEFAULT_REMINDER)
  const [importOpen, setImportOpen] = useState(false)
  const [importFocus, setImportFocus] = useState<{ day: number; serial: number } | null>(null)
  const [toast, setToast] = useState('')
  const [installPrompt, setInstallPrompt] = useState<any>(null)
  const [cloudReady, setCloudReady] = useState(false)
  const [cloudStatus, setCloudStatus] = useState('正在连接云端…')
  const [pushStatus, setPushStatus] = useState('尚未开启')
  const [testSending, setTestSending] = useState(false)
  const testSendingRef = useRef(false)
  const [isIos, setIsIos] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const account = useAccountSchedule({ cloudReady, slots, setSlots, deviceToken: ensureDeviceToken })
  const accountId = account.user?.id || ''
  const listeningActive = !starOpen && tab === 'english' && booted && !account.loading
  const listeningResultActive = listeningActive && listeningResultAccount === accountId
  const listeningPracticeActive = listeningActive && listeningPracticeAccount === accountId
  const starStore = useStarJars(accountId, booted && !account.loading)
  useEffect(() => { if (starStore.syncStatus === 'conflict') setToast('星星罐数据存在冲突，请前往设置确认') }, [starStore.syncStatus])
  const today = localDay(useCourseClock())
  const todayStars = earnedToday(starStore.state, today)
  const backupPath = accountId ? '/api/account/backup' : '/api/schedule-backup'

  useEffect(() => {
    const localSlots = readStored<Slot[]>(STORAGE.slots, [])
    const localNotes = readStored<DateNote[]>(STORAGE.notes, [])
    const localReminder = readStored<ReminderSettings>(STORAGE.reminder, DEFAULT_REMINDER)
    setSlots(localSlots); setNotes(localNotes); setReminder(localReminder)
    setSelectedDay(defaultHomeDay(new Date()))
    setBooted(true)

    const onInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event) }
    window.addEventListener('beforeinstallprompt', onInstall)
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent))
    setIsStandalone(window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone)))
    const registerWorker = () => {
      if (import.meta.env.DEV) {
        navigator.serviceWorker?.getRegistrations().then((registrations) => Promise.all(registrations.map((registration) => registration.unregister()))).catch(() => undefined)
        window.caches?.keys().then((keys) => Promise.all(keys.map((key) => window.caches.delete(key)))).catch(() => undefined)
        return
      }
      navigator.serviceWorker?.register('/sw.js', { updateViaCache: 'none' }).then(registration => registration.update()).catch(() => undefined)
    }
    const idleWindow = window as Window & { requestIdleCallback?: (callback: () => void) => number; cancelIdleCallback?: (id: number) => void }
    const idleId = idleWindow.requestIdleCallback ? idleWindow.requestIdleCallback(registerWorker) : window.setTimeout(registerWorker, 250)

    let cancelled = false
    const syncCloud = async () => {
      try {
        let token = await ensureDeviceToken()
        let state: CloudState
        try { state = await apiRequest<CloudState>('/api/state', token) }
        catch (error) {
          if (!(error instanceof Error) || !error.message.includes('凭证')) throw error
          localStorage.removeItem(DEVICE_TOKEN_KEY)
          const created = await apiRequest<{ token: string }>('/api/device', '', { method: 'POST' })
          token = created.token; localStorage.setItem(DEVICE_TOKEN_KEY, token)
          state = await apiRequest<CloudState>('/api/state', token)
        }
        if (cancelled) return
        // A timetable imported before a network request finishes must not be
        // overwritten by an older cloud snapshot. Retry any unsynced import
        // after reload before accepting remote slot data.
        const pendingRaw = localStorage.getItem(STORAGE.pendingImport)
        const pendingSlots = pendingRaw ? readStored<Slot[] | null>(STORAGE.pendingImport, null) : null
        if (pendingSlots && Array.isArray(pendingSlots)) {
          await saveCloudState(token, JSON.stringify({
            slots: pendingSlots, notes: localNotes,
            reminder: { enabled: localReminder.enabled, time: localReminder.time },
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai',
          }))
          if (localStorage.getItem(STORAGE.pendingImport) === pendingRaw) {
            localStorage.removeItem(STORAGE.pendingImport)
          }
          if (cancelled) return
          setSlots(pendingSlots)
          setNotes(localNotes)
          setReminder(localReminder)
        } else if (state.hasState) {
          setSlots(state.slots); setNotes(state.notes ?? []); setReminder(state.reminder)
        } else {
          await saveCloudState(token, JSON.stringify({ slots: localSlots, notes: localNotes, reminder: localReminder, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai' }))
        }
        setCloudReady(true); setCloudStatus('已同步到云端'); setPushStatus(state.reminder.enabled ? '通知订阅已开启，定时发送待配置' : '尚未开启')
      } catch { if (!cancelled) setCloudStatus('当前离线，数据已保存在手机') }
    }
    syncCloud()
    return () => {
      cancelled = true; window.removeEventListener('beforeinstallprompt', onInstall)
      if (idleWindow.cancelIdleCallback) idleWindow.cancelIdleCallback(idleId)
      else window.clearTimeout(idleId)
    }
  }, [])

  useEffect(() => { if (booted) localStorage.setItem(STORAGE.slots, JSON.stringify(slots)) }, [booted, slots])
  useEffect(() => { if (booted) localStorage.setItem(STORAGE.notes, JSON.stringify(notes)) }, [booted, notes])
  useEffect(() => { if (booted) localStorage.setItem(STORAGE.reminder, JSON.stringify(reminder)) }, [booted, reminder])
  useEffect(() => {
    if (!cloudReady) return
    const timer = window.setTimeout(async () => {
      const token = localStorage.getItem(DEVICE_TOKEN_KEY) || ''
      if (!token) return
      setCloudStatus('正在同步…')
      try {
        await saveCloudState(token, JSON.stringify({ slots, notes, reminder: { enabled: reminder.enabled, time: reminder.time }, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai' }))
        // Only acknowledge the import pending flag for the exact timetable
        // that the API just accepted. A newer edit must remain pending.
        const pendingRaw = localStorage.getItem(STORAGE.pendingImport)
        if (pendingRaw === JSON.stringify(slots)) localStorage.removeItem(STORAGE.pendingImport)
        setCloudStatus('已同步到云端')
      } catch { setCloudStatus('同步失败，联网后请重新打开应用') }
    }, 700)
    return () => window.clearTimeout(timer)
  }, [cloudReady, slots, notes, reminder.enabled, reminder.time])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (accountId && account.status === 'conflict' && tab !== 'settings')
      setToast('账号课表存在冲突，请前往设置确认')
  }, [accountId, account.status, tab])

  useEffect(() => {
    const syncStarRoute = () => {
      const open = window.location.hash === '#star-jars'
      setStarOpen(open)
      if (open) setTab('home')
      window.requestAnimationFrame(() => pageContentRef.current?.scrollTo({ top: 0 }))
    }
    syncStarRoute()
    window.addEventListener('popstate', syncStarRoute)
    window.addEventListener('hashchange', syncStarRoute)
    return () => {
      window.removeEventListener('popstate', syncStarRoute)
      window.removeEventListener('hashchange', syncStarRoute)
    }
  }, [])
  // Keep the native browser/PWA chrome aligned with the active page, even
  // when navigating via back/forward or a direct #star-jars URL.
  useEffect(() => {
    const root = document.documentElement
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const previous = meta?.getAttribute('content')
    root.classList.toggle('star-chrome-active', starOpen)
    root.classList.toggle('listening-result-chrome', listeningResultActive)
    root.classList.toggle('listening-practice-chrome', listeningPracticeActive)
    const token = starOpen ? '--star-status-bar-bg' : listeningResultActive ? '--listening-result-status-bar-bg' : listeningPracticeActive ? '--listening-practice-status-bar-bg' : '--app-status-bar-bg'
    const color = getComputedStyle(root).getPropertyValue(token).trim()
    if (meta && color) meta.setAttribute('content', color)
    return () => {
      root.classList.remove('star-chrome-active', 'listening-result-chrome', 'listening-practice-chrome')
      if (meta && previous != null) meta.setAttribute('content', previous)
    }
  }, [starOpen, listeningResultActive, listeningPracticeActive])

  // The English subtree stays mounted while other tabs are visible. Restore
  // its shared scroll container after React has made that subtree visible.
  useLayoutEffect(() => {
    if (!listeningActive) return
    const saved = listeningScroll.current
    pageContentRef.current?.scrollTo({ top: saved?.accountId === accountId ? saved.top : 0, behavior: 'instant' })
  }, [listeningActive, accountId])

  const openStarJars = () => {
    if (window.location.hash !== '#star-jars') window.history.pushState({ ...window.history.state, shineStarJars: true }, '', '#star-jars')
    setStarOpen(true)
    window.requestAnimationFrame(() => pageContentRef.current?.scrollTo({ top: 0 }))
  }
  const closeStarJars = () => {
    setStarOpen(false)
    if (window.history.state?.shineStarJars && window.location.hash === '#star-jars') window.history.back()
    else if (window.location.hash === '#star-jars') window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    window.requestAnimationFrame(() => pageContentRef.current?.scrollTo({ top: 0 }))
  }

  const showToast = (message: string) => setToast(message)
  const selectTab = (nextTab: Tab) => {
    if (nextTab === 'english') {
      setListeningVisited(true)
      setTab(nextTab)
      return
    }
    if (listeningActive) listeningScroll.current = { accountId, top: pageContentRef.current?.scrollTop ?? 0 }
    setTab(nextTab)
    window.requestAnimationFrame(() => pageContentRef.current?.scrollTo({ top: 0 }))
  }

  const enableReminder = async () => {
    if (isIos && !isStandalone) return showToast('请先添加到主屏幕，再从桌面打开并开启提醒')
    if (!('Notification' in window)) return showToast('当前浏览器不支持通知')
    try {
      // Request permission directly from the user gesture (required by iOS Home Screen apps).
      if (await Notification.requestPermission() !== 'granted') throw new Error('需要允许通知才能提醒你')
      const config = await apiRequest<{ pushAvailable: boolean; vapidPublicKey: string }>('/api/config')
      if (!config.pushAvailable || !config.vapidPublicKey) throw new Error('后台推送服务尚未配置，请稍后重试')
      const token = await ensureDeviceToken()
      const registration = await navigator.serviceWorker.ready
      const existing = await registration.pushManager.getSubscription()
      const subscription = existing || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToArrayBuffer(config.vapidPublicKey) })
      await apiRequest('/api/push-subscriptions', token, { method: 'POST', body: JSON.stringify(subscription.toJSON()) })
      setReminder((value) => ({ ...value, enabled: true })); setPushStatus('通知订阅已开启，定时发送待配置'); showToast('测试通知已发送，请查看手机系统通知')
    } catch (error) { showToast(error instanceof Error ? error.message : '提醒开启失败') }
  }

  const disableReminder = async () => {
    setReminder((value) => ({ ...value, enabled: false })); setPushStatus('尚未开启')
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      const token = localStorage.getItem(DEVICE_TOKEN_KEY) || ''
      if (token) await apiRequest('/api/push-subscriptions', token, { method: 'DELETE', body: JSON.stringify({ endpoint: subscription?.endpoint }) })
      await subscription?.unsubscribe(); showToast('提醒已关闭')
    } catch { showToast('提醒已关闭，云端状态稍后同步') }
  }

  const sendTestReminder = async () => {
    if (testSendingRef.current) return
    if (!window.confirm('确认发送一条测试通知？这会立即向当前设备推送明天的课程与放学时间。')) return
    if (isIos && !isStandalone) return showToast('请先添加到主屏幕，再从桌面打开测试')
    if (!reminder.enabled) return showToast('请先开启每日提醒')
    if (!cloudReady) return showToast('云端尚未连接，请联网后重试')
    if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) {
      return showToast('请先允许系统通知并开启每日提醒')
    }
    testSendingRef.current = true
    setTestSending(true)
    try {
      const registration = await navigator.serviceWorker.getRegistration()
      const subscription = await registration?.pushManager.getSubscription()
      if (!subscription) throw new Error('未找到推送订阅，请关闭并重新开启每日提醒')
      const token = await ensureDeviceToken()
      // Verify the server snapshot rather than sending a stale timetable
      // or silently rewriting reminder settings just to run a test.
      const saved = await apiRequest<CloudState>('/api/state', token)
      const noteKey = (items: DateNote[]) => JSON.stringify(items.map(({ id, date, text }) => [id, date, text]).sort((a, b) => a[0].localeCompare(b[0])))
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
      if (!matchesSavedClassTimes(slots, saved.slots) || noteKey(notes) !== noteKey(saved.notes ?? []) || saved.timezone !== timezone) {
        throw new Error('课程或备注尚未同步到云端，请确认同步成功后重试')
      }
      const result = await apiRequest<{ accepted: boolean }>('/api/reminders/test', token, {
        method: 'POST', body: JSON.stringify({ endpoint: subscription.endpoint, updatedAt: saved.updatedAt, confirmed: true }),
      })
      if (!result.accepted) throw new Error('测试通知未被推送服务接受')
      showToast('推送服务已接受测试通知，请查看手机系统通知')
    } catch (error) {
      showToast(error instanceof Error ? error.message : '测试通知发送失败')
    } finally {
      testSendingRef.current = false
      setTestSending(false)
    }
  }

  const getBackupInfo = useCallback(async () => {
    const token = await ensureDeviceToken()
    const { backup } = await apiRequest<{ backup: (BackupInfo & { code?: string }) | null }>(backupPath, token)
    const cached = readStored<BackupResult | null>(BACKUP_CODE_KEY, null)
    // Upgrade the old local-only code only if it still matches this snapshot.
    if (!accountId && backup && !backup.code && cached?.backedUpAt === backup.backedUpAt && cached.courseCount === backup.courseCount && cached.code) {
      const result = await apiRequest<{ backup: BackupInfo & { code?: string } }>(backupPath, token, {
        method: 'PATCH', body: JSON.stringify({ code: cached.code }),
      })
      return result.backup
    }
    return backup
  }, [backupPath, accountId])
  const createBackup = async () => {
    const token = await ensureDeviceToken()
    return apiRequest<BackupResult>(backupPath, token, { method: 'POST', body: JSON.stringify({ slots }) })
  }
  const repairBackupCode = async (code?: string) => {
    const token = await ensureDeviceToken()
    const { backup } = await apiRequest<{ backup: BackupInfo & { code?: string } }>(backupPath, token, {
      method: 'PATCH', body: JSON.stringify(code ? { code } : { regenerate: true }),
    })
    if (!backup.code) throw new Error('恢复码与当前备份不匹配，请检查后重试')
    return { ...backup, code: backup.code }
  }
  const readBackup = async (code: string) => {
    const token = await ensureDeviceToken()
    return apiRequest<RestoreResult>('/api/schedule-backup/restore', token, { method: 'POST', body: JSON.stringify({ code }) })
  }
  const readAccountBackup = () => apiRequest<RestoreResult>('/api/account/backup/restore', '', { cache: 'no-store' })
  const restoreBackup = (nextSlots: Slot[]) => {
    const serialized = JSON.stringify(nextSlots)
    try {
      localStorage.setItem(STORAGE.slots, serialized)
      localStorage.setItem(STORAGE.pendingImport, serialized)
    } catch { /* Still restore React state when storage is restricted. */ }
    setSlots(nextSlots)
    setCloudStatus('正在同步恢复后的课表…')
  }
  const removeBackup = async () => {
    const token = await ensureDeviceToken()
    await apiRequest(backupPath, token, { method: 'DELETE' })
    if (!accountId) { try { localStorage.removeItem(BACKUP_CODE_KEY) } catch { /* Cloud deletion has already succeeded. */ } }
  }

  const installApp = async () => {
    if (installPrompt) { await installPrompt.prompt(); setInstallPrompt(null); return }
    showToast('请在浏览器菜单中选择“添加到主屏幕”')
  }


  return (
    <div className={`app-shell${starOpen ? ' star-treehouse-active' : tab === 'home' ? ' shine-home-active' : ''}`}>
      <main className="phone-frame">
        <div className="page-content" ref={pageContentRef}>
          {starOpen ? <Suspense fallback={<StarJarSkeleton onBack={closeStarJars} />}><StarJarPage key={starStore.scopeKey} store={starStore} day={today} onBack={closeStarJars} onNotify={showToast} /></Suspense> : !booted ? (tab === 'settings' ? <SettingsSkeleton /> : tab === 'schedule' ? <ScheduleSkeleton /> : tab === 'english' ? <ListeningSkeleton /> : <HomeSkeleton />) : tab === 'english' ? (account.loading ? <ListeningSkeleton /> : null) : tab === 'home' ? <SmartHome allSlots={slots} selectedDay={selectedDay} onSelectedDay={setSelectedDay} onImport={() => setImportOpen(true)} onOpenStarJars={openStarJars} todayStars={todayStars} starJarsReady={starStore.ready} /> : (
            <Suspense fallback={tab === 'schedule' ? <ScheduleSkeleton /> : <SettingsSkeleton />}>
              {tab === 'schedule' && <SchedulePage slots={slots} onChange={setSlots} onImport={() => setImportOpen(true)} onNotify={showToast} importFocus={importFocus} />}
              {tab === 'settings' && <SettingsPage reminder={reminder} onReminderChange={setReminder} onEnable={enableReminder} onDisable={disableReminder} onTestReminder={sendTestReminder} testSending={testSending} onInstall={installApp} accountCard={<AccountCard account={account} courseCount={slots.length} />} accountScope={accountId || "anonymous"} starStore={starStore} backupActions={{ ready: cloudReady && !account.loading && (!accountId || account.connected), courseCount: slots.length, getInfo: getBackupInfo, create: createBackup, repairCode: repairBackupCode, read: readBackup, readOwn: readAccountBackup, apply: restoreBackup, remove: removeBackup }} cloudStatus={accountId ? account.message || '正在连接账号…' : cloudStatus} pushStatus={pushStatus} isIos={isIos} isStandalone={isStandalone} />}
            </Suspense>
          )}
          {booted && listeningVisited && !account.loading && <div className="listening-tab-retained" hidden={!listeningActive}>
            <Suspense fallback={<ListeningSkeleton />}>
              <ListeningPage key={accountId || 'device'} accountId={accountId} day={today} onNotify={showToast} isVisible={listeningActive} onResultChange={setListeningResultAccount} onPracticeChange={setListeningPracticeAccount} />
            </Suspense>
          </div>}
        </div>
        {!starOpen && <nav className="bottom-nav" aria-label="主导航"><NavButton active={tab === 'home'} label="首页" icon={<Home />} onClick={() => selectTab('home')} /><NavButton active={tab === 'schedule'} label="课表" icon={<CalendarDays />} onClick={() => selectTab('schedule')} /><NavButton active={tab === 'english'} label="英语" icon={<Headphones />} onClick={() => selectTab('english')} /><NavButton active={tab === 'settings'} label="设置" icon={<Settings />} onClick={() => selectTab('settings')} /></nav>}
      </main>
      {importOpen && <Suspense fallback={<div className="sheet-backdrop"><div className="sheet sheet-loading"><PanelSkeleton /></div></div>}><ImportSheet currentSlots={slots} onClose={() => setImportOpen(false)} onSave={async (nextSlots, mode, editedDay) => {
        const savedSlots = mode === 'replace' ? nextSlots : [...slots, ...nextSlots]
        const serialized = JSON.stringify(savedSlots)
        const timedCount = savedSlots.filter((slot) => Boolean(slot.startTime && slot.endTime)).length

        // First commit the exact draft to React and persistent local storage.
        // Retain the pending marker until the cloud has confirmed all class hours.
        try {
          localStorage.setItem(STORAGE.slots, serialized)
          localStorage.setItem(STORAGE.pendingImport, serialized)
        } catch { /* Keep the React state even when storage is restricted. */ }
        setSlots(savedSlots)

        if (cloudReady) {
          setCloudStatus('正在同步课程时间…')
          try {
            const token = await ensureDeviceToken()
            await saveCloudState(token, JSON.stringify({
              slots: savedSlots, notes,
              reminder: { enabled: reminder.enabled, time: reminder.time },
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai',
            }))
            await account.saveNow(savedSlots)
            const verified = await apiRequest<CloudState>('/api/state', token)
            if (!matchesSavedClassTimes(savedSlots, verified.slots)) {
              throw new Error('云端读取的课程时间与刚才保存的不一致')
            }
            if (localStorage.getItem(STORAGE.pendingImport) === serialized) {
              localStorage.removeItem(STORAGE.pendingImport)
            }
            setCloudStatus('已同步到云端')
          } catch (reason) {
            setCloudStatus('课程时间尚未确认云端同步')
            const detail = reason instanceof Error ? reason.message : '网络连接异常'
            throw new Error(`已在手机保存修改，但云端未确认：${detail}。请保持页面打开并重试保存。`)
          }
        }

        // Show exactly the weekday whose time was edited. Otherwise a Monday
        // import can appear empty immediately after opening Tuesday's timetable.
        setImportFocus({ day: editedDay, serial: Date.now() })
        setImportOpen(false)
        selectTab('schedule')
        showToast(cloudReady
          ? `已确认保存 ${savedSlots.length} 节课程，其中 ${timedCount} 节有时间`
          : `已保存到手机：${timedCount} 节有时间，云端待同步`)
      }} /></Suspense>}
      {toast && <div className="toast"><Check size={17} />{toast}</div>}
    </div>
  )
}
