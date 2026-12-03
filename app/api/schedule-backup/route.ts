import { dbQuery } from '@/db'
import { json, randomToken, requireDevice, tokenHash } from '@/lib/server/device'
import { backupSchema } from '@/lib/server/schedule-schema'

type BackupRow = { slots_json: string; backed_up_at: number }

export async function GET(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const { rows } = await dbQuery<BackupRow>(
    'SELECT slots_json, backed_up_at FROM schedule_backups WHERE device_id = $1', [device.id],
  )
  const row = rows[0]
  return json({ backup: row ? { backedUpAt: row.backed_up_at, courseCount: JSON.parse(row.slots_json).length } : null })
}

export async function POST(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const parsed = backupSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: '请先导入有效课表，再进行备份' }, { status: 400 })

  const code = randomToken()
  const hash = await tokenHash(code)
  const now = Date.now()
  // One explicit snapshot per device. A subsequent backup rotates its code.
  const { rowCount } = await dbQuery(`INSERT INTO schedule_backups (device_id, code_hash, slots_json, backed_up_at)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (device_id) DO UPDATE SET code_hash = EXCLUDED.code_hash,
      slots_json = EXCLUDED.slots_json, backed_up_at = EXCLUDED.backed_up_at
    WHERE schedule_backups.backed_up_at <= $4 - 3000`, [device.id, hash, JSON.stringify(parsed.data.slots), now])
  if (!rowCount) return json({ error: '操作太频繁，请稍后再备份' }, { status: 429 })
  return json({ code, backedUpAt: now, courseCount: parsed.data.slots.length })
}

export async function DELETE(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  await dbQuery('DELETE FROM schedule_backups WHERE device_id = $1', [device.id])
  return json({ deleted: true })
}
