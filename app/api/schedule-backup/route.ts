import { dbQuery } from '@/db'
import { json, randomToken, requireDevice, tokenHash } from '@/lib/server/device'
import { backupSchema, recoverySchema } from '@/lib/server/schedule-schema'
import { decryptBackupCode, encryptBackupCode } from '@/lib/server/backup-code'

type BackupRow = { slots_json: string; backed_up_at: number; code_hash: string; code_ciphertext: string | null }
const columns = 'slots_json, backed_up_at, code_hash, code_ciphertext'

async function findBackup(deviceId: string) {
  const { rows } = await dbQuery<BackupRow>(
    'SELECT ' + columns + ' FROM schedule_backups WHERE device_id = $1', [deviceId],
  )
  return rows[0] ?? null
}

async function readableCode(request: Request, deviceId: string, row: BackupRow) {
  if (!row.code_ciphertext) return undefined
  try {
    const code = await decryptBackupCode(request, deviceId, row.code_ciphertext)
    return await tokenHash(code) === row.code_hash ? code : undefined
  } catch { return undefined }
}

async function backupInfo(request: Request, deviceId: string, row: BackupRow) {
  const code = await readableCode(request, deviceId, row)
  return { backedUpAt: row.backed_up_at, courseCount: JSON.parse(row.slots_json).length, ...(code ? { code } : {}) }
}

export async function GET(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const row = await findBackup(device.id)
  return json({ backup: row ? await backupInfo(request, device.id, row) : null })
}

export async function POST(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const parsed = backupSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: '请先导入有效课表，再进行备份' }, { status: 400 })

  const existing = await findBackup(device.id)
  if (existing && !await readableCode(request, device.id, existing)) {
    return json({ error: '请先保存或重新生成旧备份的恢复码，再更新备份' }, { status: 409 })
  }
  const code = randomToken()
  const hash = await tokenHash(code)
  const cipher = await encryptBackupCode(request, device.id, code)
  const now = Date.now()
  // On update, never replace the existing recovery code. Return the actual
  // persisted encryption so concurrent requests cannot receive an invalid code.
  const { rows } = await dbQuery<BackupRow>(`INSERT INTO schedule_backups (device_id, code_hash, slots_json, backed_up_at, code_ciphertext)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (device_id) DO UPDATE SET
      slots_json = EXCLUDED.slots_json, backed_up_at = EXCLUDED.backed_up_at
    WHERE schedule_backups.code_ciphertext IS NOT NULL AND schedule_backups.backed_up_at <= $4 - 3000
    RETURNING ${columns}`, [device.id, hash, JSON.stringify(parsed.data.slots), now, cipher])
  if (!rows[0]) return json({ error: '操作太频繁或备份状态已改变，请稍后重试' }, { status: 429 })
  const info = await backupInfo(request, device.id, rows[0])
  if (!info.code) return json({ error: '恢复码暂时无法读取，请重新打开设置页' }, { status: 409 })
  return json(info)
}

// Upgrade an existing hash-only backup without replacing its courses or date.
// A cached/pasted old code must match the original hash. Otherwise, explicit
// regeneration is supported only for a backup whose code is not recoverable.
export async function PATCH(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  const body = await request.json().catch(() => null)
  const oldCode = recoverySchema.safeParse(body)
  const regenerate = Boolean(body && typeof body === 'object' && 'regenerate' in body && body.regenerate === true)
  if (!oldCode.success && !regenerate) return json({ error: '恢复码格式不正确' }, { status: 400 })
  const row = await findBackup(device.id)
  if (!row) return json({ error: '还没有备份，请先备份课表' }, { status: 404 })
  const info = await backupInfo(request, device.id, row)
  if (info.code) return json({ backup: info })
  if (!regenerate && (!oldCode.success || await tokenHash(oldCode.data.code) !== row.code_hash)) {
    return json({ backup: info })
  }
  const code = regenerate ? randomToken() : oldCode.success ? oldCode.data.code : ''
  const hash = await tokenHash(code)
  const cipher = await encryptBackupCode(request, device.id, code)
  const { rows } = await dbQuery<BackupRow>(`UPDATE schedule_backups SET code_hash = $2, code_ciphertext = $3
    WHERE device_id = $1 AND code_hash = $4 AND code_ciphertext IS NOT DISTINCT FROM $5
    RETURNING ${columns}`, [device.id, hash, cipher, row.code_hash, row.code_ciphertext])
  if (!rows[0]) return json({ error: '备份状态已改变，请重新打开设置页' }, { status: 409 })
  return json({ backup: await backupInfo(request, device.id, rows[0]) })
}

export async function DELETE(request: Request) {
  const device = await requireDevice(request)
  if (!device) return json({ error: '设备凭证无效' }, { status: 401 })
  await dbQuery('DELETE FROM schedule_backups WHERE device_id = $1', [device.id])
  return json({ deleted: true })
}
