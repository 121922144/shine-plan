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
