import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
const transpile = path => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const presentation = moduleUrl(transpile('../src/coursePresentation.ts'))
const source = transpile('../lib/server/widget-schedule.ts').replace("'../../src/coursePresentation'", "'" + presentation + "'")
const { widgetSchedule, widgetTargetDate } = await import(moduleUrl(source))
test('only requested weekday, sorted periods, no private IDs; missing last time stays unknown', () => {
 const slots = [{id:'secret',day:2,period:2,name:'数学'}, {id:'x',day:2,period:1,name:'语文',startTime:'08:20',endTime:'09:00'}, {id:'y',day:3,period:1,name:'体育'}]
 assert.deepEqual(widgetSchedule(slots,2),{day:2,courses:[{period:1,name:'语文',startTime:'08:20',endTime:'09:00'},{period:2,name:'数学',startTime:null,endTime:null}],dismissal:null})
 assert.deepEqual(widgetSchedule(slots,6),{day:6,courses:[],dismissal:null})
 assert.equal(widgetSchedule(slots.slice(1),2).dismissal,'09:00')
})

test('automatic widget target switches only after a successful scheduled delivery and rolls over dates', () => {
 assert.deepEqual(widgetTargetDate('2026-12-15',false),{date:'2026-12-15',day:2,view:'today'})
 assert.deepEqual(widgetTargetDate('2026-12-15',true),{date:'2026-12-16',day:3,view:'tomorrow'})
 assert.deepEqual(widgetTargetDate('2026-12-31',true),{date:'2027-01-01',day:5,view:'tomorrow'})
 assert.deepEqual(widgetTargetDate('2026-12-18',true),{date:'2026-12-19',day:6,view:'tomorrow'})
 assert.deepEqual(widgetTargetDate('2026-12-19',false),{date:'2026-12-19',day:6,view:'today'})
 assert.equal(widgetTargetDate('2026-02-30',true),null)
 assert.equal(widgetTargetDate('invalid',false),null)
})
test('auto API uses successful daily records, not test notification timestamps', () => {
 const route = readFileSync(new URL('../app/api/widget/schedule/route.ts',import.meta.url),'utf8')
 assert.match(route,/r\.status = 'sent'/)
 assert.match(route,/r\.local_date = \$3/)
 assert.match(route,/l\.user_id = w\.user_id/)
 assert.match(route,/r\.sent_at <= \$2/)
})
