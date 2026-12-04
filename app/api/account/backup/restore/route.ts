import { dbQuery } from '@/db'
import { accountUser, noAccount } from '@/lib/server/account-auth'
import { json } from '@/lib/server/device'
import { scheduleSchema } from '@/lib/server/schedule-schema'

export async function GET(request: Request) {
  const user = await accountUser(request)
  if (!user) return noAccount()

  // The authenticated session determines ownership. No recovery code, device
  // token, or client-supplied account ID can select another user's snapshot.
  const { rows } = await dbQuery<{ slots_json: string; backed_up_at: number }>(
    'SELECT slots_json, backed_up_at FROM schedule_backups WHERE device_id = $1',
    ['account:' + user.id],
  )
  const row = rows[0]
  if (!row) return json({ error: '还没有账号备份，请先备份课表' }, { status: 404 })
  let raw: unknown
  try { raw = JSON.parse(row.slots_json) } catch { return json({ error: '备份课表格式不正确' }, { status: 422 }) }
  const slots = scheduleSchema.min(1).safeParse(raw)
  if (!slots.success) return json({ error: '备份课表格式不正确' }, { status: 422 })
  // Read-only. Applying the snapshot still requires confirmation in the UI
  // and uses the normal account sync / conflict-resolution path.
  return json({ slots: slots.data, backedUpAt: row.backed_up_at })
}
