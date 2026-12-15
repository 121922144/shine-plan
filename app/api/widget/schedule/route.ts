import { dbQuery } from '@/db'
import { json, tokenHash } from '@/lib/server/device'
import { scheduleSchema } from '@/lib/server/schedule-schema'
import { widgetSchedule } from '@/lib/server/widget-schedule'

export async function GET(request: Request) {
  const authorization = request.headers.get('authorization') || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return json({ error: '小组件连接码无效' }, { status: 401 })
  const dayText = new URL(request.url).searchParams.get('day')
  if (dayText === null || !/^[0-6]$/.test(dayText)) return json({ error: '星期参数无效' }, { status: 400 })
  const { rows } = await dbQuery<{ slots_json: string }>(
    'SELECT a.slots_json FROM account_widget_tokens w JOIN account_timetables a ON a.user_id = w.user_id WHERE w.token_hash = $1 AND w.expires_at > $2',
    [await tokenHash(token), Date.now()])
  if (!rows[0]) return json({ error: '连接码已失效，请重新连接' }, { status: 401 })
  let slots
  try { slots = scheduleSchema.safeParse(JSON.parse(rows[0].slots_json)) }
  catch { return json({ error: '课表数据格式不正确' }, { status: 500 }) }
  if (!slots.success) return json({ error: '课表数据格式不正确' }, { status: 500 })
  return json(widgetSchedule(slots.data, Number(dayText)))
}
