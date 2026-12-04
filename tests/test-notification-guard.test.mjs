import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const mod = (source) => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
const db = mod('export const dbQuery=(...args)=>globalThis.__guardDb(...args)')
const push = mod('export const sendWebPush=(...args)=>globalThis.__guardPush(...args)')
const device = mod("export const json=(data,init)=>Response.json(data,init);export const requireDevice=async()=>({id:'test-device'})")
const reminder = mod("export const tomorrowReminder=()=>({date:'2026-12-05',title:'明天课程',body:'课程提醒'})")
let source = ts.transpileModule(readFileSync(new URL('../app/api/reminders/test/route.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
for (const [path, uri] of Object.entries({ zod: import.meta.resolve('zod'), '@/db': db, '@/lib/server/device': device, '@/lib/server/push': push, '@/lib/reminder-message': reminder })) source = source.replaceAll("'" + path + "'", "'" + uri + "'")
const { POST } = await import(mod(source))
let queries = 0, pushes = 0
globalThis.__guardDb = async sql => {
  queries++
  return { rows: sql.startsWith('SELECT') ? [{endpoint:'https://example.test/sub',p256dh:'test-key',auth:'test-auth',last_success_at:null,slots_json:'[]',notes_json:'[]',timezone:'Asia/Shanghai',updated_at:1}] : [], rowCount:1 }
}
globalThis.__guardPush = async () => { pushes++; return new Response(null,{status:201}) }
const request = body => new Request('https://example.test/api/reminders/test',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
test('old or unconfirmed clients cannot send test notifications; explicit confirmation still works', async () => {
  const body = { endpoint:'https://example.test/sub',updatedAt:1 }
  assert.equal((await POST(request(body))).status,400)
  assert.equal((await POST(request({...body,confirmed:false}))).status,400)
  assert.equal(queries,0); assert.equal(pushes,0)
  assert.equal((await POST(request({...body,confirmed:true}))).status,200)
  assert.equal(pushes,1)
})
