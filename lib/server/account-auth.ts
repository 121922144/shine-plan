import { createNeonAuth } from '@neon/auth/next/server'
import { json } from './device'

export function getAuth() {
  const baseUrl = process.env.SHINE_NEON_AUTH_URL
  const secret = process.env.SHINE_AUTH_COOKIE_SECRET
  if (!baseUrl || !secret || secret.length < 32) return null
  return createNeonAuth({ baseUrl, cookies: { secret, sessionDataTtl: 30 } })
}

export async function accountUser(request: Request) {
  const auth = getAuth()
  if (!auth) return null
  if (request.method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin) return null
  const { data: session } = await auth.getSession()
  const user = session?.user
  return user?.id && user.emailVerified ? { id: user.id, email: user.email } : null
}

export const noAccount = () => json({ error: '请先使用邮箱验证码登录' }, { status: 401 })
