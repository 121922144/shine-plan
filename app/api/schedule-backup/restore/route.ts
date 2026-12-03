import { dbQuery } from '@/db'
import { json, requireDevice, tokenHash } from '@/lib/server/device'
import { recoverySchema, scheduleSchema } from '@/lib/server/schedule-schema'

export async function POST(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const parsed = recoverySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: '恢复码格式不正确，请粘贴完整恢复码' }, { status: 400 })
  const hash = await tokenHash(parsed.data.code)
  const { rows } = await dbQuery<{ slots_json: string; backed_up_at: number }>(
    'SELECT slots_json, backed_up_at FROM schedule_backups WHERE code_hash = $1', [hash],
  )
  const row = rows[0]
  if (!row) return json({ error: '恢复码无效或备份已被替换、删除' }, { status: 404 })
  const slots = scheduleSchema.min(1).safeParse(JSON.parse(row.slots_json))
  if (!slots.success) return json({ error: '备份课表格式不正确' }, { status: 422 })
  // Reading a snapshot never edits either device. The user must confirm first.
  return json({ slots: slots.data, backedUpAt: row.backed_up_at })
}
