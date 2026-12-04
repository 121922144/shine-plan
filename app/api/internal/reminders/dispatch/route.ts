import { dbQuery, getRuntimeEnv } from '@/db'
import { json } from '@/lib/server/device'
import { sendWebPush } from '@/lib/server/push'
import { localClock, tomorrowReminder, type ReminderNote, type ReminderSlot } from '@/lib/reminder-message'

type ReminderRow = {
  device_id: string
  slots_json: string
  notes_json: string
  reminder_time: string
  timezone: string
}
type SubscriptionRow = { endpoint: string; p256dh: string; auth: string }


async function dispatchReminders(request: Request) {
  const env = getRuntimeEnv()
  const authorization = request.headers.get('authorization') || ''
  const hasDispatchSecret = Boolean(env.DISPATCH_SECRET && authorization === `Bearer ${env.DISPATCH_SECRET}`)
  const hasCronSecret = Boolean(env.CRON_SECRET && authorization === `Bearer ${env.CRON_SECRET}`)
  if (!hasDispatchSecret && !hasCronSecret) {
    return json({ error: '无权执行提醒任务' }, { status: 401 })
  }

  const now = new Date()
  const { rows: results } = await dbQuery<ReminderRow>(`SELECT s.device_id, COALESCE(a.slots_json, s.slots_json) AS slots_json, s.notes_json, s.reminder_time, s.timezone
    FROM device_states s LEFT JOIN account_devices l ON l.device_id = s.device_id
    LEFT JOIN account_timetables a ON a.user_id = l.user_id WHERE s.reminder_enabled = TRUE`)
  let sent = 0
  let skipped = 0
  let failed = 0

  for (const row of results) {
    try {
      const clock = localClock(now, row.timezone)
      if (clock.time < row.reminder_time) { skipped += 1; continue }

      const deliveryId = `${row.device_id}:${clock.date}`
      // Unique key prevents duplicate daily notifications when dispatch is retried.
      const { rowCount } = await dbQuery(`INSERT INTO reminder_deliveries
        (id, device_id, local_date, status)
        VALUES ($1, $2, $3, 'sending')
        ON CONFLICT (device_id, local_date) DO NOTHING
        RETURNING id`, [deliveryId, row.device_id, clock.date])
      if (!rowCount) { skipped += 1; continue }

      const { rows: subscriptions } = await dbQuery<SubscriptionRow>(
        'SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE device_id = $1',
        [row.device_id],
      )
      const { title, body } = tomorrowReminder(now, row.timezone, JSON.parse(row.slots_json) as ReminderSlot[], JSON.parse(row.notes_json) as ReminderNote[])
      let delivered = false

      for (const subscription of subscriptions) {
        try {
          const response = await sendWebPush(
            { endpoint: subscription.endpoint, expirationTime: null, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
            { title, body, url: '/', tag: `bag-plan-${clock.date}` },
          )
          if (response.ok) {
            delivered = true
            await dbQuery(
              'UPDATE push_subscriptions SET last_success_at = $1, failure_count = 0 WHERE endpoint = $2',
              [Date.now(), subscription.endpoint],
            )
          } else if (response.status === 404 || response.status === 410) {
            await dbQuery('DELETE FROM push_subscriptions WHERE endpoint = $1', [subscription.endpoint])
          } else {
            await dbQuery('UPDATE push_subscriptions SET failure_count = failure_count + 1 WHERE endpoint = $1', [subscription.endpoint])
          }
        } catch {
          await dbQuery('UPDATE push_subscriptions SET failure_count = failure_count + 1 WHERE endpoint = $1', [subscription.endpoint])
        }
      }

      if (delivered) {
        await dbQuery(`UPDATE reminder_deliveries SET status = 'sent', sent_at = $1 WHERE id = $2`, [Date.now(), deliveryId])
        await dbQuery('UPDATE device_states SET last_sent = $1 WHERE device_id = $2', [clock.date, row.device_id])
        sent += 1
      } else {
        await dbQuery('DELETE FROM reminder_deliveries WHERE id = $1', [deliveryId])
        failed += 1
      }
    } catch {
      failed += 1
    }
  }

  return json({ checked: results.length, sent, skipped, failed })
}

// Vercel Cron invokes GET; an external scheduler may invoke POST.
// Both use the same protected dispatch logic. Cron schedule is not enabled yet.
export async function GET(request: Request) {
  return dispatchReminders(request)
}

export async function POST(request: Request) {
  return dispatchReminders(request)
}
