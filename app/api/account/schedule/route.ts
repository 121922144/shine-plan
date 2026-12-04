import { z } from 'zod'
import { dbQuery } from '@/db'
import { json, requireDevice } from '@/lib/server/device'
import { accountUser, noAccount } from '@/lib/server/account-auth'
import { scheduleSchema } from '@/lib/server/schedule-schema'

type Row = { slots_json: string; revision: number }
const input = z.object({ slots: scheduleSchema, revision: z.number().int().positive().nullable() })
const data = (row?: Row) => ({ slots: row ? JSON.parse(row.slots_json) : null, revision: row?.revision ?? null })

export async function GET(request: Request) {
  const user = await accountUser(request)
  if (!user) return noAccount()
  const { rows } = await dbQuery<Row>('SELECT slots_json, revision FROM account_timetables WHERE user_id = $1', [user.id])
  return json(data(rows[0]))
}

export async function PUT(request: Request) {
  const user = await accountUser(request)
  if (!user) return noAccount()
  const parsed = input.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: '课表格式不正确' }, { status: 400 })
  const { slots, revision } = parsed.data
  const { rows } = revision === null
    ? await dbQuery<Row>(`INSERT INTO account_timetables (user_id, slots_json, revision)
        VALUES ($1, $2, 1) ON CONFLICT (user_id) DO NOTHING RETURNING slots_json, revision`, [user.id, JSON.stringify(slots)])
    : await dbQuery<Row>(`UPDATE account_timetables SET slots_json = $2, revision = revision + 1
        WHERE user_id = $1 AND revision = $3 RETURNING slots_json, revision`, [user.id, JSON.stringify(slots), revision])
  if (!rows[0]) return json({ error: '另一台设备已修改课表，请先确认保留哪一份', conflict: true }, { status: 409 })
  return json(data(rows[0]))
}

// Link only an authenticated device, independently of its notification settings.
export async function POST(request: Request) {
  const user = await accountUser(request)
  if (!user) return noAccount()
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const { rowCount } = await dbQuery(`INSERT INTO account_devices (device_id, user_id)
    SELECT $1, user_id FROM account_timetables WHERE user_id = $2
    ON CONFLICT (device_id) DO UPDATE SET user_id = EXCLUDED.user_id`, [device.id, user.id])
  return rowCount ? json({ linked: true }) : json({ error: '请先确认账号课表' }, { status: 409 })
}

export async function DELETE(request: Request) {
  // A device may unbind itself after session expiry, but never access another
  // device's account data. Keep this operation same-origin.
  if (request.headers.get('origin') !== new URL(request.url).origin) return noAccount()
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  await dbQuery('DELETE FROM account_devices WHERE device_id = $1', [device.id])
  return json({ linked: false })
}
