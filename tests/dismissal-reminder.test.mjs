import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../lib/reminder-message.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const { dismissalForDay, notificationTitle, notificationBody, nextLocalDay, tomorrowReminder } =
  await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)

const lesson = (period, name, startTime, endTime) => ({ day: 5, period, name, startTime, endTime })
const friday = '2026-12-04'
const regular = lesson(7, '数学', '15:40', '16:20')
const care = lesson(8, '基础托管课', '16:30', '17:30')

test('uses the last actual lesson, including care, in period order', () => {
  const slots = [care, regular]
  assert.deepEqual(dismissalForDay(slots), { status: 'set', time: '17:30' })
  assert.equal(notificationTitle(5, slots), '明天共2节课•17:30放学')
  assert.equal(notificationBody(5, slots, [], friday), '数学、基础托管课。')
  assert.equal(slots[0], care)
})

test('does not fall back to an earlier lesson when the last lesson has no time', () => {
  const slots = [regular, lesson(8, '基础托管课')]
  assert.deepEqual(dismissalForDay(slots), { status: 'unset' })
  const body = notificationBody(5, slots, [], friday)
  assert.equal(notificationTitle(5, slots), '明天共2节课•放学时间未设置')
  assert.match(body, /请前往课表页完善下课时间/)
  assert.doesNotMatch(body, /16:20/)
})

test('invalid or reversed hours are not treated as dismissal', () => {
  assert.equal(dismissalForDay([lesson(8, '托管课', '17:00', '25:00')]).status, 'unset')
  assert.equal(dismissalForDay([lesson(8, '托管课', '17:00', '16:30')]).status, 'unset')
})

test('ignores empty or rest slots and keeps real lessons', () => {
  assert.deepEqual(dismissalForDay([regular, lesson(8, '休息')]), { status: 'set', time: '16:20' })
  assert.deepEqual(dismissalForDay([lesson(8, '午休'), lesson(7, '')]), { status: 'no-course' })
})

test('no-course reminders omit dismissal, and existing notes remain', () => {
  const body = notificationBody(6, [], [{ date: '2026-12-05', text: '带水杯' }], '2026-12-05')
  assert.match(body, /没有课程/)
  assert.match(body, /带水杯/)
  assert.doesNotMatch(body, /放学时间/)
  assert.equal(notificationTitle(6, []), '明天没有课程，安心休息吧')
  assert.equal(notificationTitle(5, []), '明天暂无课程安排')
})

test('long course lists cannot truncate dismissal information', () => {
  const slots = Array.from({ length: 8 }, (_, i) => lesson(i + 1, '课程'.repeat(15), '16:30', '17:30'))
  const body = notificationBody(5, slots, [{ date: friday, text: '提醒'.repeat(40) }], friday)
  assert.ok(body.length <= 240)
  assert.equal(notificationTitle(5, slots), '明天共8节课•17:30放学')
})

test('tomorrow handles month rollover and selects correct weekday', () => {
  assert.deepEqual(nextLocalDay(2026, 12, 31), { date: '2027-01-01', weekday: 5 })
})


test('shared preview and scheduled message use the saved timezone and tomorrow only', () => {
  const now = new Date('2026-12-03T16:30:00Z') // Friday 00:30 in Shanghai; Thursday in UTC
  const slots = [{ ...regular, day: 5 }, { ...care, day: 6 }]
  const notes = [{ date: '2026-12-05', text: '带水杯' }, { date: '2026-12-04', text: '不要混入' }]
  const result = tomorrowReminder(now, 'Asia/Shanghai', slots, notes)
  assert.equal(result.date, '2026-12-05')
  assert.equal(result.title, '明天共1节课•17:30放学')
  assert.match(result.body, /基础托管课/)
  assert.match(result.body, /带水杯/)
  assert.doesNotMatch(result.body, /数学|不要混入/)
})

test('six-course title uses requested punctuation and excludes rest slots', () => {
  const slots = ['语文', '音乐', '体育', '身心成长', '道德与法治', '基础托管'].map((name, i) => lesson(i + 1, name, '16:30', '17:30'))
  slots.push(lesson(7, '休息'))
  assert.equal(notificationTitle(5, slots), '明天共6节课•17:30放学')
  assert.equal(notificationBody(5, slots, [], friday), '语文、音乐、体育、身心成长、道德与法治、基础托管。')
})
