import { z } from 'zod'

// Keep cloud synchronization and backups on the same timetable format.
export const scheduleSchema = z.array(z.object({
  id: z.string().min(1).max(80),
  day: z.number().int().min(1).max(5),
  period: z.number().int().min(1).max(8),
  name: z.string().trim().min(1).max(30),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
}).superRefine((slot, context) => {
  const start = slot.startTime
  const end = slot.endTime
  if (Boolean(start) !== Boolean(end) || (start && end && end <= start)) {
    context.addIssue({ code: 'custom', path: ['endTime'], message: '课程开始与结束时间应成对填写，结束时间必须晚于开始时间' })
  }
})).max(80)

export const backupSchema = z.object({ slots: scheduleSchema.min(1) })
export const recoverySchema = z.object({ code: z.string().trim().regex(/^[A-Za-z0-9_-]{43}$/) })
