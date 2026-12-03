export type ReminderSlot = { day: number; period: number; name: string; startTime?: string; endTime?: string }
export type ReminderNote = { date: string; text: string }
export type Dismissal = { status: 'no-course' } | { status: 'unset' } | { status: 'set'; time: string }

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/

function orderedCourses(slots: ReminderSlot[]) {
  return slots.filter((slot) => {
    const name = slot.name.trim()
    return name && !/^(?:休息|无课|没有课程|无课程|空白|空课|午休|午餐|课间休息|这一节休息一下[～~！!]?)$/.test(name)
  }).sort((left, right) => left.period - right.period)
}

/** Find the last real lesson first. Never infer dismissal from an earlier lesson. */
export function dismissalForDay(slots: ReminderSlot[]): Dismissal {
  const courses = orderedCourses(slots)
  const last = courses.at(-1)
  if (!last) return { status: 'no-course' }
  const end = last.endTime
  if (!end || !CLOCK.test(end) || (last.startTime && (!CLOCK.test(last.startTime) || last.startTime >= end))) {
    return { status: 'unset' }
  }
  return { status: 'set', time: end }
}

export function nextLocalDay(year: number, month: number, day: number) {
  const calendarDate = new Date(Date.UTC(year, month - 1, day + 1, 12))
  return { date: calendarDate.toISOString().slice(0, 10), weekday: calendarDate.getUTCDay() }
}

function truncate(value: string, limit: number) {
  if (limit <= 0) return ''
  if (value.length <= limit) return value
  return value.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, '') + '…'
}

export function notificationTitle(weekday: number, slots: ReminderSlot[]) {
  const courses = orderedCourses(slots)
  const dismissal = dismissalForDay(courses)
  if (dismissal.status === 'no-course') {
    return weekday === 0 || weekday === 6 ? '明天没有课程，安心休息吧' : '明天暂无课程安排'
  }
  return `明天共${courses.length}节课•${dismissal.status === 'set' ? dismissal.time + '放学' : '放学时间未设置'}`
}

export function notificationBody(weekday: number, slots: ReminderSlot[], notes: ReminderNote[], targetDate: string) {
  const orderedSlots = orderedCourses(slots)
  const dayNotes = notes.filter((note) => note.date === targetDate && note.text.trim()).map((note) => note.text.trim())
  const courseText = orderedSlots.length
    ? `${orderedSlots.map((slot) => slot.name).join('、')}。`
    : `明天${WEEKDAYS[weekday]}没有课程。`
  const dismissal = dismissalForDay(orderedSlots)
  const hint = dismissal.status === 'unset' ? '\n请前往课表页完善下课时间。' : ''
  const main = truncate(courseText, 240 - hint.length) + hint
  const note = dayNotes.length ? `\n另外记得：${dayNotes.join('、')}。` : ''
  const remaining = 240 - main.length
  return main + (remaining > 1 ? truncate(note, remaining) : '')
}

export function localClock(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || ''
  return {
    year: Number(value('year')),
    month: Number(value('month')),
    day: Number(value('day')),
    date: `${value('year')}-${value('month')}-${value('day')}`,
    time: `${value('hour')}:${value('minute')}`,
  }
}

export function tomorrowReminder(now: Date, timezone: string, slots: ReminderSlot[], notes: ReminderNote[]) {
  const clock = localClock(now, timezone)
  const tomorrow = nextLocalDay(clock.year, clock.month, clock.day)
  const daySlots = slots.filter((slot) => slot.day === tomorrow.weekday)
  return { date: tomorrow.date, title: notificationTitle(tomorrow.weekday, daySlots), body: notificationBody(tomorrow.weekday, daySlots, notes, tomorrow.date) }
}
