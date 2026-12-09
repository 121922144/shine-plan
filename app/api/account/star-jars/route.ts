import { z } from 'zod'
import { dbQuery } from '@/db'
import { json } from '@/lib/server/device'
import { accountUser, noAccount } from '@/lib/server/account-auth'
import { parseStarJarState, STAR_JAR_LIMITS } from '@/src/features/starJarState'

type Row = { state_json: string; revision: number; backed_up_at: number | null }
const fields = 'state_json, revision, backed_up_at'
const result = (row?: Row) => ({ state: row ? parseStarJarState(row.state_json) : null, revision: row?.revision ?? null, backedUpAt: row?.backed_up_at ?? null })
const conflict = () => json({ error: '云端星星罐已更新，请重新同步后确认。' }, { status: 409 })
const revision = z.number().int().positive().max(Number.MAX_SAFE_INTEGER)
const update = z.object({ state: z.unknown(), revision: revision.nullable() })
const backup = z.object({ operation: z.enum(['backup','restore']), revision, backedUpAt: z.number().int().nonnegative().nullable() })
async function userFor(request: Request) {
  const user = await accountUser(request)
  return user && request.headers.get('x-star-account') === user.id ? user : null
}
export async function GET(request: Request) {
  const user = await userFor(request)
  if (!user) return noAccount()
  if (new URL(request.url).searchParams.get('backup') === '1') {
    const { rows } = await dbQuery<{ backup_json: string | null; backed_up_at: number | null; revision: number }>(
      'SELECT backup_json, backed_up_at, revision FROM account_star_jars WHERE user_id=$1', [user.id])
    const row = rows[0]
    if (!row || row.backup_json === null || row.backed_up_at === null) return json({ error: '还没有手动备份' }, { status: 404 })
    return json({ state: parseStarJarState(row.backup_json), backedUpAt: row.backed_up_at, revision: row.revision })
  }
  const { rows } = await dbQuery<Row>('SELECT ' + fields + ' FROM account_star_jars WHERE user_id = $1', [user.id])
  return json(result(rows[0]))
}
export async function PUT(request: Request) {
  const user = await userFor(request)
  if (!user) return noAccount()
  const raw = await request.text()
  if (new TextEncoder().encode(raw).length > 3_500_000) return json({ error: '星星罐记录过多，无法同步；本机数据仍保留。' }, { status: 413 })
  let body: unknown
  try { body = JSON.parse(raw) } catch { return json({ error: '数据格式不正确' }, { status: 400 }) }
  const parsed = update.safeParse(body)
  if (!parsed.success || !parsed.data.state) return json({ error: '数据格式不正确' }, { status: 400 })
  let serialized: string
  try {
    const state = parseStarJarState(JSON.stringify(parsed.data.state))
    if (state.jars.length > STAR_JAR_LIMITS.jars || new Set(state.jars.map(j => j.id)).size !== state.jars.length || new Set(state.records.map(r => r.id)).size !== state.records.length) throw new Error()
    if (Array.isArray(state.tasks)) throw new Error()
    serialized = JSON.stringify(state)
  } catch { return json({ error: '星星罐数据格式不正确，本机数据未覆盖。' }, { status: 400 }) }
  const { rows } = parsed.data.revision === null
    ? await dbQuery<Row>('INSERT INTO account_star_jars (user_id,state_json) VALUES ($1,$2) ON CONFLICT (user_id) DO NOTHING RETURNING ' + fields, [user.id,serialized])
    : await dbQuery<Row>('UPDATE account_star_jars SET state_json=$2, revision=revision+1 WHERE user_id=$1 AND revision=$3 RETURNING ' + fields, [user.id,serialized,parsed.data.revision])
  return rows[0] ? json(result(rows[0])) : conflict()
}
export async function POST(request: Request) {
  const user = await userFor(request)
  if (!user) return noAccount()
  const parsed = backup.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: '备份参数不正确' }, { status: 400 })
  const { operation, revision: rev, backedUpAt } = parsed.data
  const { rows } = operation === 'backup'
    ? await dbQuery<Row>('UPDATE account_star_jars SET backup_json=state_json, backed_up_at=GREATEST($4::bigint, COALESCE(backed_up_at,0)+1) WHERE user_id=$1 AND revision=$2 AND backed_up_at IS NOT DISTINCT FROM $3::bigint RETURNING ' + fields, [user.id,rev,backedUpAt,Date.now()])
    : await dbQuery<Row>('UPDATE account_star_jars SET state_json=backup_json, revision=revision+1 WHERE user_id=$1 AND revision=$2 AND backed_up_at IS NOT DISTINCT FROM $3::bigint AND backup_json IS NOT NULL RETURNING ' + fields, [user.id,rev,backedUpAt])
  return rows[0] ? json(result(rows[0])) : conflict()
}
