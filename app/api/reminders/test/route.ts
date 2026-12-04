import { z } from 'zod'
import { dbQuery } from '@/db'
import { json, requireDevice } from '@/lib/server/device'
import { sendWebPush } from '@/lib/server/push'
import { tomorrowReminder, type ReminderNote, type ReminderSlot } from '@/lib/reminder-message'

const requestSchema = z.object({
  endpoint: z.string().url().startsWith('https://').max(2048),
  updatedAt: z.number().int().nonnegative(),
  confirmed: z.literal(true),
})

type TestRow = {
  endpoint: string; p256dh: string; auth: string; last_success_at: number | null
  slots_json: string; notes_json: string; timezone: string; updated_at: number
}

export async function POST(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: '请刷新页面并确认发送测试通知后重试' }, { status: 400 })

  // Only the subscription belonging to the authenticated device and this
  // browser is eligible. The client never supplies notification text or keys.
  const { rows } = await dbQuery<TestRow>(`SELECT p.endpoint, p.p256dh, p.auth, p.last_success_at,
    s.slots_json, s.notes_json, s.timezone, s.updated_at
    FROM push_subscriptions p JOIN device_states s ON s.device_id = p.device_id
    WHERE p.device_id = $1 AND p.endpoint = $2`, [device.id, parsed.data.endpoint])
  const row = rows[0]
  if (!row) return json({ error: '未找到当前设备的推送订阅，请重新开启每日提醒' }, { status: 409 })
  if (row.updated_at !== parsed.data.updatedAt) return json({ error: '课表正在同步，请重新点击测试' }, { status: 409 })
  if (row.last_success_at && Date.now() - row.last_success_at < 5000) {
    return json({ error: '刚刚已发送通知，请间隔几秒再试' }, { status: 429 })
  }

  const { date, title, body } = tomorrowReminder(new Date(), row.timezone,
    JSON.parse(row.slots_json) as ReminderSlot[], JSON.parse(row.notes_json) as ReminderNote[])
  try {
    const response = await sendWebPush(
      { endpoint: row.endpoint, expirationTime: null, keys: { p256dh: row.p256dh, auth: row.auth } },
      { title: `【测试】${title}`, body, url: '/', tag: 'bag-plan-test-reminder' },
      60,
    )
    if (!response.ok) {
      if (response.status === 404 || response.status === 410) {
        await dbQuery('DELETE FROM push_subscriptions WHERE device_id = $1 AND endpoint = $2', [device.id, row.endpoint])
        return json({ error: '推送订阅已失效，请关闭并重新开启每日提醒' }, { status: 409 })
      }
      return json({ error: `推送服务拒绝测试通知（HTTP ${response.status}）` }, { status: 502 })
    }
  } catch {
    return json({ error: '测试推送请求失败，请检查网络和后台推送配置' }, { status: 502 })
  }

  // This is not a scheduled delivery. Do not reserve a daily delivery,
  // modify reminder settings, or update device_states.last_sent.
  await dbQuery('UPDATE push_subscriptions SET last_success_at = $1, failure_count = 0 WHERE device_id = $2 AND endpoint = $3',
    [Date.now(), device.id, row.endpoint]).catch(() => undefined)
  return json({ accepted: true, date, body })
}
