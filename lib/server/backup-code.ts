// Encrypt recovery codes with the authenticated device's high-entropy token.
// Domain separation keeps this key independent of the device token's stored hash.
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const decode = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

async function keyFor(request: Request) {
  const token = (request.headers.get('authorization') || '').slice(7)
  const key = await crypto.subtle.digest('SHA-256', encoder.encode('shine-plan/schedule-backup/v1:' + token))
  return crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export async function encryptBackupCode(request: Request, deviceId: string, code: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(deviceId) },
    await keyFor(request), encoder.encode(code),
  )
  return ['v1', encode(iv), encode(new Uint8Array(cipher))].join(':')
}

export async function decryptBackupCode(request: Request, deviceId: string, ciphertext: string) {
  const [version, iv, cipher] = ciphertext.split(':')
  if (version !== 'v1' || !iv || !cipher) throw new Error('Invalid encrypted recovery code')
  return decoder.decode(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode(iv), additionalData: encoder.encode(deviceId) },
    await keyFor(request), decode(cipher),
  ))
}
