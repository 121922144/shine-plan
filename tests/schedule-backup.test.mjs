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
const imports = { '@/db': mockDb, '@/lib/server/device': deviceUrl, '@/lib/server/schedule-schema': schemaUrl }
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
    const [device_id, code_hash, slots_json, backed_up_at] = params
    const old = snapshots.get(device_id)
    if (old && old.backed_up_at > backed_up_at - 3000) return { rowCount: 0, rows: [] }
    snapshots.set(device_id, { code_hash, slots_json, backed_up_at }); return { rowCount: 1, rows: [] }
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

test('backup round trip: auth, independent snapshot, another device restores by code, rotation and deletion', async () => {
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
    assert.deepEqual(await (await backup.GET(request('GET', tokenA))).json(), { backup: { backedUpAt: created.backedUpAt, courseCount: 2 } })
    assert.equal((await restore.POST(request('POST', 'invalid', { code: created.code }))).status, 401)
    assert.equal((await restore.POST(request('POST', tokenB, { code: 'bad' }))).status, 400)
    assert.equal((await restore.POST(request('POST', tokenB, { code: randomToken() }))).status, 404)
    const restored = await (await restore.POST(request('POST', tokenB, { code: ` ${created.code} ` }))).json()
    assert.deepEqual(restored, { slots, backedUpAt: created.backedUpAt })
    assert.equal(snapshots.size, 1)
    assert.equal((await backup.POST(request('POST', tokenA, { slots }))).status, 429)
    now += 4000
    const newer = await (await backup.POST(request('POST', tokenA, { slots: [slots[1]] }))).json()
    assert.notEqual(newer.code, created.code)
    assert.equal((await restore.POST(request('POST', tokenB, { code: created.code }))).status, 404)
    await backup.DELETE(request('DELETE', tokenB))
    assert.equal((await restore.POST(request('POST', tokenB, { code: newer.code }))).status, 200)
    await backup.DELETE(request('DELETE', tokenA))
    assert.equal((await restore.POST(request('POST', tokenB, { code: newer.code }))).status, 404)
  } finally { Date.now = originalNow; snapshots.clear() }
})
