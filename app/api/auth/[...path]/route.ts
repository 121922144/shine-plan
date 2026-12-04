import { getAuth } from '@/lib/server/account-auth'
import { json } from '@/lib/server/device'

type Context = { params: Promise<{ path: string[] }> }
const permittedPost = new Set(['email-otp/send-verification-otp', 'sign-in/email-otp', 'get-session', 'sign-out'])
const notFound = () => json({ error: '不支持此登录方式' }, { status: 404 })
const unavailable = () => json({ error: '账号登录尚未配置' }, { status: 503 })

// Neon handles challenge issuance, OTP throttling, verification, and same-origin
// HTTP-only session cookies. Never send the cookie secret to the client.
export async function GET(request: Request, context: Context) {
  if ((await context.params).path.join('/') !== 'get-session') return notFound()
  const auth = getAuth()
  return auth ? auth.handler().GET(request, context) : unavailable()
}
export async function POST(request: Request, context: Context) {
  if (!permittedPost.has((await context.params).path.join('/'))) return notFound()
  const auth = getAuth()
  return auth ? auth.handler().POST(request, context) : unavailable()
}
