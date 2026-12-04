import { dbQuery } from '@/db'
import { accountUser, noAccount } from '@/lib/server/account-auth'
import { json, tokenHash } from '@/lib/server/device'
import * as backup from '@/app/api/schedule-backup/route'

// Reuse the existing backup format and cross-device recovery endpoint. A
// dedicated server-only token identifies the account, not an individual device.
async function forward(request: Request, handler: (request: Request) => Promise<Response>) {
  const user = await accountUser(request)
  if (!user) return noAccount()
  const secret = process.env.SHINE_ACCOUNT_BACKUP_SECRET
  if (!secret || secret.length < 32) return json({ error: '账号备份尚未配置' }, { status: 503 })
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signed = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode('shine-account-backup/v1:' + user.id)))
  const token = btoa(String.fromCharCode(...signed)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
  const id = 'account:' + user.id
  const hash = await tokenHash(token)
  await dbQuery('INSERT INTO devices (id, token_hash, created_at) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [id, hash, Date.now()])
  const headers = new Headers({ authorization: 'Bearer ' + token, 'content-type': 'application/json' })
  const body = request.method === 'POST' || request.method === 'PATCH' ? await request.text() : undefined
  return handler(new Request(request.url, { method: request.method, headers, body }))
}

export const GET = (request: Request) => forward(request, backup.GET)
export const POST = (request: Request) => forward(request, backup.POST)
export const PATCH = (request: Request) => forward(request, backup.PATCH)
export const DELETE = (request: Request) => forward(request, backup.DELETE)
