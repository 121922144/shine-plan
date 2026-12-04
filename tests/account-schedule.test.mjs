import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const moduleUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64')
function compile(path, replacements = {}) {
  let result = ts.transpileModule(readFileSync(new URL('../' + path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  for (const [key, value] of Object.entries(replacements)) result = result.replaceAll("'" + key + "'", "'" + value + "'")
  return moduleUrl(result)
}
const db = moduleUrl('export const dbQuery = (...args) => globalThis.__accountScheduleTestDb(...args)')
const device = compile('lib/server/device.ts', { '@/db': db })
const schema = compile('lib/server/schedule-schema.ts', { zod: import.meta.resolve('zod') })
const auth = moduleUrl(`export const accountUser = async request => { const id = request.headers.get('x-test-user'); return id ? {id, email: id+'@example.test'} : null }; export const noAccount = () => Response.json({error:'请先登录'}, {status:401})`)
const route = await import(compile('app/api/account/schedule/route.ts', { '@/db': db, '@/lib/server/device': device, '@/lib/server/account-auth': auth, '@/lib/server/schedule-schema': schema, zod: import.meta.resolve('zod') }))
const { tokenHash, randomToken } = await import(device)
const tokenA = randomToken(), tokenB = randomToken()
const owners = new Map([[await tokenHash(tokenA), 'device-a'], [await tokenHash(tokenB), 'device-b']])
const accounts = new Map(), links = new Map()
globalThis.__accountScheduleTestDb = async (sql, values) => {
  const [id, json, revision] = values
  if (sql.startsWith('SELECT id FROM devices')) return { rows: owners.has(id) ? [{ id: owners.get(id) }] : [] }
  if (sql.startsWith('SELECT slots_json')) return { rows: accounts.has(id) ? [accounts.get(id)] : [] }
  if (sql.startsWith('INSERT INTO account_timetables')) {
    if (accounts.has(id)) return { rows: [] }
    const row = { slots_json: json, revision: 1 }; accounts.set(id, row); return { rows: [row] }
  }
  if (sql.startsWith('UPDATE account_timetables')) {
    const prior = accounts.get(id)
    if (prior?.revision !== revision) return { rows: [] }
    const row = { slots_json: json, revision: revision + 1 }; accounts.set(id, row); return { rows: [row] }
  }
  if (sql.startsWith('INSERT INTO account_devices')) {
    if (!accounts.has(json)) return {rowCount: 0}
    links.set(id, json); return { rowCount: 1 }
  }
  if (sql.startsWith('DELETE FROM account_devices')) { links.delete(id); return { rowCount: 1 } }
  throw new Error('Unexpected SQL: ' + sql)
}
const slots = [{ id: 'one', day: 1, period: 1, name: '数学', startTime: '08:00', endTime: '08:40' }]
const req = (method, user, body, token) => new Request('https://example.test/api/account/schedule', { method, headers: { origin: 'https://example.test', ...(user ? {'x-test-user':user} : {}), ...(token ? {authorization:'Bearer '+token} : {}), 'content-type':'application/json' }, ...(body ? {body: JSON.stringify(body)} : {}) })
test('requires account, isolates accounts, preserves existing schedule and rejects stale device writes', async () => {
  assert.equal((await route.GET(req('GET'))).status, 401)
  assert.equal((await route.PUT(req('PUT', null, {slots,revision:null}))).status, 401)
  assert.deepEqual(await (await route.GET(req('GET','a'))).json(), {slots:null,revision:null})
  const first = await (await route.PUT(req('PUT','a',{slots,revision:null}))).json()
  assert.deepEqual(first,{slots,revision:1})
  assert.deepEqual(await (await route.GET(req('GET','b'))).json(), {slots:null,revision:null})
  assert.equal((await route.PUT(req('PUT','a',{slots:[],revision:null}))).status,409)
  const second = await (await route.PUT(req('PUT','a',{slots:[],revision:1}))).json()
  assert.deepEqual(second,{slots:[],revision:2})
  assert.equal((await route.PUT(req('PUT','a',{slots,revision:1}))).status,409)
  assert.deepEqual(await (await route.GET(req('GET','a'))).json(),second)
  assert.equal((await route.POST(req('POST','a',null,tokenA))).status,200)
  assert.equal((await route.POST(req('POST','a',null,tokenB))).status,200)
  assert.equal(links.get('device-a'),'a'); assert.equal(links.get('device-b'),'a')
  assert.equal((await route.POST(req('POST','b',null,tokenB))).status,409)
  assert.equal((await route.DELETE(req('DELETE',null,null,tokenA))).status,200)
  assert.equal(links.has('device-a'),false); assert.equal(links.get('device-b'),'a')
  assert.deepEqual(await (await route.GET(req('GET','a'))).json(),second)
})
