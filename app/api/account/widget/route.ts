import { dbQuery } from '@/db'
import { accountUser, noAccount } from '@/lib/server/account-auth'
import { json, randomToken, tokenHash } from '@/lib/server/device'

const LIFETIME = 180 * 24 * 60 * 60 * 1000

export async function GET(request: Request) {
  const user = await accountUser(request)
  if (!user) return noAccount()
  const { rows } = await dbQuery<{ expires_at: number }>(
    'SELECT expires_at FROM account_widget_tokens WHERE user_id = $1', [user.id])
  const expiresAt = rows[0]?.expires_at ?? null
  return json({ active: expiresAt !== null && expiresAt > Date.now(), expiresAt })
}

export async function POST(request: Request) {
  const user = await accountUser(request)
  if (!user) return noAccount()
  const token = randomToken(32)
  const expiresAt = Date.now() + LIFETIME
  const { rowCount } = await dbQuery(
    'INSERT INTO account_widget_tokens (user_id, token_hash, expires_at) SELECT user_id, $2, $3 FROM account_timetables WHERE user_id = $1 ON CONFLICT (user_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at',
    [user.id, await tokenHash(token), expiresAt])
  if (!rowCount) return json({ error: '请先完成账号课表同步' }, { status: 409 })
  return json({ token, expiresAt })
}

export async function DELETE(request: Request) {
  const user = await accountUser(request)
  if (!user) return noAccount()
  await dbQuery('DELETE FROM account_widget_tokens WHERE user_id = $1', [user.id])
  return json({ active: false, expiresAt: null })
}
