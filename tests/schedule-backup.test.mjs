import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

// Load the actual handlers with an isolated in-memory SQL adapter (no real user data).
const moduleUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
function compile(path, replacements = {}) {
  let result = ts.transpileModule(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
  for (const [key, value] of Object.entries(replacements)) result = result.replaceAll(`'${key}'`, `'${value}'`)
  return moduleUrl(result)
}
const mockDb = moduleUrl('export const dbQuery = (...args) => globalThis.__scheduleBackupTestDb(...args)')
const deviceUrl = compile('lib/server/device.ts', { '@/db': mockDb })
const schemaUrl = compile('lib/server/schedule-schema.ts', { zod: import.meta.resolve('zod') })
const codeUrl = compile('lib/server/backup-code.ts')
const imports = { '@/lib/server/backup-code': codeUrl, '@/db': mockDb, '@/lib/server/device': deviceUrl, '@/lib/server/schedule-schema': schemaUrl }
const { randomToken, tokenHash } = await import(deviceUrl)
const backup = await import(compile('app/api/schedule-backup/route.ts', imports))
const restore = await import(compile('app/api/schedule-backup/restore/route.ts', imports))
const { scheduleSchema } = await import(schemaUrl)
const tokenA = randomToken(), tokenB = randomToken()
const identities = new Map([[await tokenHash(tokenA), 'a'], [await tokenHash(tokenB), 'b']])
const snapshots = new Map()
const slots = [{ id: 'one', day: 1, period: 1, name: '数学', startTime: '08:00', endTime: '08:40' }, { id: 'two', day: 1, period: 2, name: '语文' }]
let now = Date.now()
globalThis.__scheduleBackupTestDb = async (query, params) => {
  if (query.includes('FROM devices')) return { rows: identities.has(params[0]) ? [{ id: identities.get(params[0]) }] : [] }
  if (query.startsWith('INSERT INTO schedule_backups')) {
    const [device_id, code_hash, slots_json, backed_up_at, code_ciphertext] = params
    const old = snapshots.get(device_id)
    if (old && (!old.code_ciphertext || old.backed_up_at > backed_up_at - 3000)) return { rowCount: 0, rows: [] }
    const row = old ? { ...old, slots_json, backed_up_at } : { code_hash, slots_json, backed_up_at, code_ciphertext }
    snapshots.set(device_id, row); return { rowCount: 1, rows: [row] }
  }
  if (query.startsWith('UPDATE schedule_backups')) {
    const [device_id, code_hash, code_ciphertext, previousHash, previousCipher] = params
    const old = snapshots.get(device_id)
    if (!old || old.code_hash !== previousHash || old.code_ciphertext !== previousCipher) return { rowCount: 0, rows: [] }
    const row = { ...old, code_hash, code_ciphertext }
    snapshots.set(device_id, row); return { rowCount: 1, rows: [row] }
  }
  if (query.includes('WHERE device_id = $1')) {
    if (query.startsWith('DELETE')) { snapshots.delete(params[0]); return { rowCount: 1, rows: [] } }
    return { rows: snapshots.has(params[0]) ? [snapshots.get(params[0])] : [] }
  }
  if (query.includes('WHERE code_hash = $1')) return { rows: [...snapshots.values()].filter((row) => row.code_hash === params[0]) }
  throw new Error(`Unexpected SQL: ${query}`)
}
function request(method, token, body) {
  return new Request('https://example.test/api/schedule-backup', { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })
}

test('shared schema preserves optional times and rejects partial or reversed hours', () => {
  assert.deepEqual(scheduleSchema.parse(slots), slots)
  assert.equal(scheduleSchema.safeParse([{ ...slots[0], endTime: undefined }]).success, false)
  assert.equal(scheduleSchema.safeParse([{ ...slots[0], endTime: '07:50' }]).success, false)
})

test('backup round trip: auth, independent snapshot, another device restores by code, stable code, encrypted owner lookup, and deletion', async () => {
  const originalNow = Date.now
  Date.now = () => now
  try {
    assert.equal((await backup.POST(request('POST', 'invalid', { slots }))).status, 401)
    assert.equal((await backup.POST(request('POST', tokenA, { slots: [] }))).status, 400)
    const first = await backup.POST(request('POST', tokenA, { slots, notes: [{ text: 'private' }], reminder: { enabled: true } }))
    assert.equal(first.status, 200)
    assert.equal(first.headers.get('cache-control'), 'no-store')
    const created = await first.json()
    assert.match(created.code, /^[A-Za-z0-9_-]{43}$/)
    assert.notEqual(snapshots.get('a').code_hash, created.code)
    assert.equal(snapshots.get('a').code_hash, await tokenHash(created.code))
    assert.deepEqual(JSON.parse(snapshots.get('a').slots_json), slots)
    assert.deepEqual(await (await backup.GET(request('GET', tokenB))).json(), { backup: null })
    assert.deepEqual(await (await backup.GET(request('GET', tokenA))).json(), { backup: created })
    assert.notEqual(snapshots.get('a').code_ciphertext, created.code)
    assert.ok(!snapshots.get('a').code_ciphertext.includes(created.code))
    const { decryptBackupCode } = await import(codeUrl)
    await assert.rejects(() => decryptBackupCode(request('GET', tokenB), 'a', snapshots.get('a').code_ciphertext))
    await assert.rejects(() => decryptBackupCode(request('GET', tokenA), 'b', snapshots.get('a').code_ciphertext))
    assert.equal((await restore.POST(request('POST', 'invalid', { code: created.code }))).status, 401)
    assert.equal((await restore.POST(request('POST', tokenB, { code: 'bad' }))).status, 400)
    assert.equal((await restore.POST(request('POST', tokenB, { code: randomToken() }))).status, 404)
    const restored = await (await restore.POST(request('POST', tokenB, { code: ` ${created.code} ` }))).json()
    assert.deepEqual(restored, { slots, backedUpAt: created.backedUpAt })
    assert.equal(snapshots.size, 1)
    assert.equal((await backup.POST(request('POST', tokenA, { slots }))).status, 429)
    now += 4000
    const newer = await (await backup.POST(request('POST', tokenA, { slots: [slots[1]] }))).json()
    assert.equal(newer.code, created.code)
    assert.deepEqual(await (await backup.GET(request('GET', tokenA))).json(), { backup: newer })
    assert.deepEqual(await (await restore.POST(request('POST', tokenB, { code: created.code }))).json(), { slots: [slots[1]], backedUpAt: newer.backedUpAt })
    assert.deepEqual(await (await backup.PATCH(request('PATCH', tokenA, { regenerate: true }))).json(), { backup: newer })
    await backup.DELETE(request('DELETE', tokenB))
    assert.equal((await restore.POST(request('POST', tokenB, { code: newer.code }))).status, 200)
    await backup.DELETE(request('DELETE', tokenA))
    assert.equal((await restore.POST(request('POST', tokenB, { code: newer.code }))).status, 404)
  } finally { Date.now = originalNow; snapshots.clear() }
})

test('legacy backup preserves an existing code or regenerates only with explicit owner action', async () => {
  try {
    const oldCode = randomToken()
    const oldHash = await tokenHash(oldCode)
    const row = { code_hash: oldHash, code_ciphertext: null, slots_json: JSON.stringify(slots), backed_up_at: now - 10000 }
    snapshots.set('a', row)
    assert.deepEqual(await (await backup.GET(request('GET', tokenA))).json(), { backup: { backedUpAt: row.backed_up_at, courseCount: 2 } })
    assert.equal((await backup.POST(request('POST', tokenA, { slots: [slots[1]] }))).status, 409)
    assert.equal((await backup.PATCH(request('PATCH', 'invalid', { code: oldCode }))).status, 401)
    assert.equal((await backup.PATCH(request('PATCH', tokenB, { code: oldCode }))).status, 404)
    const unmatched = await (await backup.PATCH(request('PATCH', tokenA, { code: randomToken() }))).json()
    assert.equal(unmatched.backup.code, undefined)
    assert.deepEqual(snapshots.get('a'), row)
    const migrated = await (await backup.PATCH(request('PATCH', tokenA, { code: oldCode }))).json()
    assert.equal(migrated.backup.code, oldCode)
    assert.equal(snapshots.get('a').code_hash, oldHash)
    assert.equal(snapshots.get('a').backed_up_at, row.backed_up_at)
    assert.equal(snapshots.get('a').slots_json, row.slots_json)
    assert.equal((await restore.POST(request('POST', tokenB, { code: oldCode }))).status, 200)
    assert.deepEqual(await (await backup.GET(request('GET', tokenA))).json(), migrated)

    // A lost legacy code can be replaced without touching the snapshot.
    snapshots.set('a', row)
    const repaired = await (await backup.PATCH(request('PATCH', tokenA, { regenerate: true }))).json()
    assert.notEqual(repaired.backup.code, oldCode)
    assert.equal(repaired.backup.backedUpAt, row.backed_up_at)
    assert.equal(snapshots.get('a').slots_json, row.slots_json)
    assert.equal((await restore.POST(request('POST', tokenB, { code: oldCode }))).status, 404)
    assert.deepEqual(await (await restore.POST(request('POST', tokenB, { code: repaired.backup.code }))).json(), { slots, backedUpAt: row.backed_up_at })
    assert.deepEqual(await (await backup.PATCH(request('PATCH', tokenA, { regenerate: true }))).json(), repaired)
  } finally { snapshots.clear() }
})
