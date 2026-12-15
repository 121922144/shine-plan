import type { Slot } from '../../src/domain'
import { courseTimeLabel } from '../../src/coursePresentation'

export function widgetSchedule(slots: Slot[], day: number) {
  const periods = new Map<number, Slot>()
  if (day >= 1 && day <= 5) for (const slot of slots) {
    if (slot.day === day && slot.name.trim() && slot.period >= 1 && slot.period <= 8) periods.set(slot.period, slot)
  }
  const courses = [...periods.values()].sort((a, b) => a.period - b.period).map(slot => ({
    period: slot.period, name: slot.name,
    startTime: courseTimeLabel(slot) ? slot.startTime! : null,
    endTime: courseTimeLabel(slot) ? slot.endTime! : null,
  }))
  return { day, courses, dismissal: courses.at(-1)?.endTime ?? null }
}

/** Interpret a phone's local calendar date without applying the server timezone. */
export function widgetTargetDate(date: string, pushed: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const target = new Date(date + 'T12:00:00Z')
  if (!Number.isFinite(target.getTime()) || target.toISOString().slice(0, 10) !== date) return null
  if (pushed) target.setUTCDate(target.getUTCDate() + 1)
  return { date: target.toISOString().slice(0, 10), day: target.getUTCDay(), view: pushed ? 'tomorrow' as const : 'today' as const }
}
