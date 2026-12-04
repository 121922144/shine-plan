import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
function compile(path, replacements = {}) {
  let output = ts.transpileModule(readFileSync(new URL('../' + path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  for (const [key, value] of Object.entries(replacements)) output = output.replaceAll("'" + key + "'", "'" + value + "'")
  return moduleUrl(output)
}
const db = moduleUrl('export const dbQuery = (...args) => globalThis.__accountBackupRestoreTestDb(...args)')
const device = compile('lib/server/device.ts', { '@/db': db })
const schema = compile('lib/server/schedule-schema.ts', { zod: import.meta.resolve('zod') })
const auth = moduleUrl(`export const accountUser = async request => { const id = request.headers.get('x-test-user'); return id ? {id, email:id+'@example.test'} : null }; export const noAccount = () => Response.json({error:'请先登录'}, {status:401})`)
const { GET } = await import(compile('app/api/account/backup/restore/route.ts', { '@/db': db, '@/lib/server/device': device, '@/lib/server/account-auth': auth, '@/lib/server/schedule-schema': schema }))
const a = {id:'a', day:1, period:1, name:'数学', startTime:'08:00', endTime:'08:40'}
const b = {id:'b', day:2, period:2, name:'语文'}
const snapshots = new Map([
  ['account:a', {slots_json:JSON.stringify([a]), backed_up_at:123}],
  ['account:b', {slots_json:JSON.stringify([b]), backed_up_at:456}],
  ['anonymous-device', {slots_json:JSON.stringify([b]), backed_up_at:789}],
  ['account:invalid', {slots_json:'not json', backed_up_at:1}],
  ['account:empty', {slots_json:'[]', backed_up_at:2}],
])
const calls = []
globalThis.__accountBackupRestoreTestDb = async (sql, values) => {
  assert.equal(sql, 'SELECT slots_json, backed_up_at FROM schedule_backups WHERE device_id = $1')
  assert.equal(values.length, 1)
  calls.push(values[0])
  return { rows:snapshots.has(values[0]) ? [snapshots.get(values[0])] : [] }
}
const request = user => new Request('https://example.test/api/account/backup/restore?accountId=b&code=old-code', {headers:{...(user ? {'x-test-user':user} : {}), authorization:'Bearer anonymous-device'}})

test('authenticated account backup restore is read-only, code-free and scoped to the session', async () => {
  const unauthenticated = await GET(request())
  assert.equal(unauthenticated.status, 401)
  assert.deepEqual(calls, [])
  const first = await GET(request('a'))
  assert.equal(first.status, 200)
  assert.equal(first.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await first.json(), {slots:[a], backedUpAt:123})
  const second = await GET(request('b'))
  assert.deepEqual(await second.json(), {slots:[b], backedUpAt:456})
  assert.deepEqual(calls, ['account:a', 'account:b'])
  assert.equal((await GET(request('anonymous-device'))).status, 404)
  assert.equal((await GET(request('invalid'))).status, 422)
  assert.equal((await GET(request('empty'))).status, 422)
  assert.equal(snapshots.get('account:a').slots_json, JSON.stringify([a]))
})
