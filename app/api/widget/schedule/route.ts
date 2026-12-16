import { dbQuery } from '@/db'
import { json, tokenHash } from '@/lib/server/device'
import { scheduleSchema } from '@/lib/server/schedule-schema'
import { widgetSchedule, widgetTargetDate } from '@/lib/server/widget-schedule'

export async function GET(request: Request) {
  const authorization = request.headers.get('authorization') || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return json({ error: '小组件连接码无效' }, { status: 401 })
  const params = new URL(request.url).searchParams
  const dayText = params.get('day')
  const localDate = params.get('date')
  if (localDate !== null && !widgetTargetDate(localDate, false)) return json({ error: '日期参数无效' }, { status: 400 })
  if (localDate === null && (dayText === null || !/^[0-6]$/.test(dayText))) return json({ error: '星期参数无效' }, { status: 400 })
  const hash = await tokenHash(token)
  const now = Date.now()
  // Check only actual daily deliveries for devices currently linked to this account.
  // Test notifications do not write reminder_deliveries and cannot trigger a switch.
  const { rows } = localDate === null
    ? await dbQuery<{ slots_json: string; pushed?: boolean }>(
      'SELECT a.slots_json FROM account_widget_tokens w JOIN account_timetables a ON a.user_id = w.user_id WHERE w.token_hash = $1 AND w.expires_at > $2', [hash, now])
    : await dbQuery<{ slots_json: string; pushed?: boolean }>(
      `SELECT a.slots_json, EXISTS (
        SELECT 1 FROM account_devices l JOIN reminder_deliveries r ON r.device_id = l.device_id
        WHERE l.user_id = w.user_id AND r.local_date = $3 AND r.status = 'sent' AND r.sent_at IS NOT NULL AND r.sent_at <= $2
      ) AS pushed FROM account_widget_tokens w JOIN account_timetables a ON a.user_id = w.user_id
      WHERE w.token_hash = $1 AND w.expires_at > $2`, [hash, now, localDate])
  if (!rows[0]) return json({ error: '连接码已失效，请重新连接' }, { status: 401 })
  let slots
  try { slots = scheduleSchema.safeParse(JSON.parse(rows[0].slots_json)) }
  catch { return json({ error: '课表数据格式不正确' }, { status: 500 }) }
  if (!slots.success) return json({ error: '课表数据格式不正确' }, { status: 500 })
  if (localDate === null) return json(widgetSchedule(slots.data, Number(dayText)))
  const target = widgetTargetDate(localDate, rows[0].pushed === true)!
  return json({ ...widgetSchedule(slots.data, target.day), date: target.date, view: target.view })
}
