import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const code = ts.transpileModule(readFileSync(new URL('../src/features/starJarState.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { emptyStarJarState, applyStarJarAction: apply, earnedToday, jarLevel, jarArtLevel, localDay, parseStarJarState, completedStarJars } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
const time = new Date(2026, 11, 8, 12).getTime()
const day = localDay(new Date(time))
const create = (state, id = 'a', target = 200) => apply(state, { type: 'create', id, jar: { name: '日常表现', target, reward: '去公园' } })
const award = (state, amount, id = 'a', recordId = 'r1') => apply(state, { type: 'earn', id, amount, recordId, time })
test('custom jars have independent targets and points', () => {
  const state = award(create(create(emptyStarJarState()), 'b', 100), 128)
  assert.deepEqual(state.jars.map(j => [j.target, j.points]), [[200,128],[100,0]])
  assert.equal(jarLevel(state.jars[0]), 50)
  assert.equal(earnedToday(state, day), 128)
})
test('redemption cannot occur early and archives a normally filled jar', () => {
  const state = award(create(emptyStarJarState()), 210)
  assert.throws(() => apply(create(emptyStarJarState()), { type: 'redeem', id: 'a', time, recordId:'r2' }), /还没有集满/)
  const next = apply(state, { type: 'redeem', id: 'a', time, recordId:'r2' })
  assert.equal(next.jars.length, 0)
  assert.equal(next.records[0].note, '去公园')
  assert.equal(earnedToday(next, day), 200)
  assert.equal(completedStarJars(next).length, 1)
  assert.equal(completedStarJars(next)[0].target, 200)
  assert.equal(completedStarJars(next)[0].reward, '去公园')
  assert.equal(jarLevel({ target:200,points:199 }), 75)
})
test('reject invalid amount, target and negative balance', () => {
  assert.throws(() => create(emptyStarJarState(), 'a', 0))
  const state = create(emptyStarJarState())
  for (const v of [0, -1, 1.5, NaN, Infinity]) assert.throws(() => award(state, v))
  assert.throws(() => apply(state, { type: 'adjust', id: 'a', amount: 1, time, recordId:'r2' }), /不够/)
})
test('edits preserve balance, corrections are recorded, delete preserves history', () => {
  let state = award(create(emptyStarJarState()), 20)
  state = apply(state, { type: 'edit', id:'a', jar: { name:'作业打卡', target:100, reward:'阅读' } })
  assert.equal(state.jars[0].points, 20)
  state = apply(state, { type:'adjust', id:'a', amount: 3, note:'重复录入', time, recordId:'r2' })
  assert.equal(earnedToday(state, day), 17)
  state = apply(state, { type:'delete', id:'a' })
  assert.equal(state.jars.length,0)
  assert.equal(state.records.length,2)
  assert.deepEqual(parseStarJarState(JSON.stringify(state)),state)
})
test('task checks are idempotent and scoped to each day', () => {
  let state = emptyStarJarState()
  for (let n=0;n<2;n++) state=apply(state,{type:'task',day,task:'packed',completed:true})
  assert.deepEqual(state.tasks[day],['packed'])
  assert.equal(state.tasks['2026-12-09'],undefined)
  assert.equal(earnedToday(state,day),0)
  state=apply(state,{type:'task',day,task:'packed',completed:false})
  assert.deepEqual(state.tasks[day],[])
})
test('malformed stored state is rejected rather than overwritten', () => {
  assert.throws(() => parseStarJarState('broken'))
  assert.throws(() => parseStarJarState(JSON.stringify({version:1,jars:[{id:'a',target:0}],records:[],tasks:{}})))
})
test('duplicate record cannot add points twice', () => {
  const state = award(create(emptyStarJarState()), 5)
  assert.deepEqual(award(state,5), state)
})

test('eleven illustrated states preserve initial literal rewards and grow with progress', () => {
  for (const n of [0,1,2]) assert.equal(jarArtLevel({ points:n, target:200 }), n)
  assert.equal(jarArtLevel({ points:3, target:200 }),25)
  assert.equal(jarArtLevel({ points:4, target:200 }),4)
  assert.equal(jarArtLevel({ points:5, target:200 }),10)
  assert.equal(jarArtLevel({ points:49, target:200 }),10)
  assert.equal(jarArtLevel({ points:50, target:200 }),30)
  assert.equal(jarArtLevel({ points:75, target:200 }),30)
  assert.equal(jarArtLevel({ points:99, target:200 }),30)
  assert.equal(jarArtLevel({ points:3, target:3 }),100)
  assert.equal(jarArtLevel({ points:4, target:4 }),100)
  assert.equal(jarArtLevel({ points:5, target:5 }),100)
  assert.equal(jarArtLevel({ points:100, target:200 }),50)
  assert.equal(jarArtLevel({ points:149, target:200 }),50)
  assert.equal(jarArtLevel({ points:150, target:200 }),75)
  assert.equal(jarArtLevel({ points:179, target:200 }),75)
  assert.equal(jarArtLevel({ points:180, target:200 }),90)
  assert.equal(jarArtLevel({ points:199, target:200 }),90)
  assert.equal(jarArtLevel({ points:200, target:200 }),100)
  assert.equal(jarArtLevel({ points:220, target:200 }),100)
  assert.equal(jarArtLevel({ points:1, target:1 }),100)
  assert.equal(jarArtLevel({ points:2, target:2 }),100)
  const stages = [0,1,2,25,4,10,30,50,75,90,100]
  let last = 0
  for (let points=0; points<=220; points++) {
    const level=stages.indexOf(jarArtLevel({ points, target:200 }))
    assert.ok(level >= 0)
    assert.ok(level >= last)
    last=level
  }
})

test('full artwork takes priority for all small targets and overfilled jars', () => {
  for (let target=1; target<=4; target++) {
    for (let points=0; points<target; points++) {
      assert.equal(jarArtLevel({ points, target }), [0,1,2,25][points])
    }
    for (let points=target; points<=target+5; points++) {
      assert.equal(jarArtLevel({ points, target }),100)
    }
  }
  assert.equal(jarArtLevel({ points:4, target:5 }),4)
  assert.equal(jarArtLevel({ points:5, target:10 }),50)
  assert.equal(jarArtLevel({ points:8, target:10 }),75)
  assert.equal(jarArtLevel({ points:9, target:10 }),90)
  assert.equal(jarArtLevel({ points:10, target:10 }),100)
})

test('earn only credits remaining capacity and blocks further earning when full', () => {
  const state = award(create(emptyStarJarState()), 198)
  const next = award(state, 10, 'a', 'r2')
  assert.equal(next.jars[0].points, 200)
  assert.equal(next.records[0].delta, 2)
  assert.equal(earnedToday(next, day), 200)
  assert.throws(() => award(next, 1, 'a', 'r3'), /已集满/)
  assert.deepEqual(award(next, 10, 'a', 'r2'), next)
})
test('legacy overflow is preserved until redeemed or corrected', () => {
  const state = award(create(emptyStarJarState()), 200)
  state.jars[0].points = 208
  const loaded = parseStarJarState(JSON.stringify(state))
  assert.equal(loaded.jars[0].points, 208)
  assert.throws(() => award(loaded, 1, 'a', 'r2'), /已集满/)
  const next = apply(loaded, { type:'redeem', id:'a', recordId:'r2', time })
  assert.equal(next.jars[0].points, 8)
})
test('cannot reduce target below existing balance but can edit other fields', () => {
  const state = award(create(emptyStarJarState()), 20)
  assert.throws(() => apply(state, { type:'edit', id:'a', jar:{ name:'作业', target:10, reward:'阅读' } }), /目标不能低于/)
  assert.equal(apply(state, { type:'edit', id:'a', jar:{ name:'作业', target:20, reward:'阅读' } }).jars[0].points, 20)
})

test('completed jars preserve the original goal and reward in synced history', () => {
  const full = award(create(create(emptyStarJarState()), 'b'), 200)
  const action = { type:'redeem', id:'a', recordId:'r2', time }
  const next = apply(full, action)
  assert.deepEqual(next.jars.map(j => j.id), ['b'])
  assert.deepEqual(apply(next, action), next)
  const saved = parseStarJarState(JSON.stringify(next))
  assert.deepEqual(completedStarJars(saved), [{id:'r2',jarId:'a',name:'日常表现',target:200,points:200,reward:'去公园',time}])
  const later = apply(saved, {type:'delete', id:'b'})
  assert.deepEqual(completedStarJars(later), completedStarJars(saved))
  assert.equal(earnedToday(later,day),200)
})
test('old redeemed records remain visible even without an active jar', () => {
  const old = emptyStarJarState()
  old.records.push({id:'old',jarId:'deleted',jarName:'作业打卡',kind:'redeem',delta:-100,note:'绘本',date:day,time})
  old.records.push({id:'adjustment',jarId:'deleted',jarName:'作业打卡',kind:'adjust',delta:-5,note:'调整',date:day,time})
  assert.equal(completedStarJars(old).length,1)
  assert.equal(completedStarJars(old)[0].name,'作业打卡')
  assert.equal(completedStarJars(old)[0].target,100)
})

test('delete one completed collection by redemption id without changing the ledger', () => {
  let state = apply(award(create(emptyStarJarState()), 200), {type:'redeem', id:'a', recordId:'r2', time})
  state = apply(award(create(state), 200, 'a', 'r3'), {type:'redeem', id:'a', recordId:'r4', time})
  state = award(create(state, 'b'), 7, 'b', 'r5')
  const before = JSON.stringify(state)
  const next = apply(state, {type:'delete-completed', id:'r2'})
  assert.deepEqual(completedStarJars(next).map(j => j.id), ['r4'])
  assert.deepEqual(next.records,state.records)
  assert.deepEqual(next.jars,state.jars)
  assert.equal(earnedToday(next,day),earnedToday(state,day))
  assert.equal(JSON.stringify(state),before)
  assert.equal(apply(next,{type:'delete-completed',id:'r2'}),next)
  assert.deepEqual(completedStarJars(parseStarJarState(JSON.stringify(next))),completedStarJars(next))
  assert.equal(completedStarJars(parseStarJarState(before)).length,2)
  assert.throws(() => apply(next,{type:'delete-completed',id:'r1'}))
  assert.throws(() => parseStarJarState(JSON.stringify({...next,deletedCompletedIds:['r1']})))
  assert.throws(() => parseStarJarState(JSON.stringify({...next,deletedCompletedIds:['r2','r2']})))
})

test('undo removes exactly the actual award and its record, including a capped award', () => {
  const before = award(create(emptyStarJarState()), 198)
  const state = award(before, 10, 'a', 'r2')
  const next = apply(state, {type:'undo-earn', id:'a', earnRecordId:'r2', time:time+4999})
  assert.deepEqual(next, before)
  assert.equal(earnedToday(next, day),198)
  assert.deepEqual(parseStarJarState(JSON.stringify(next)), next)
  assert.throws(() => apply(next, {type:'undo-earn', id:'a', earnRecordId:'r2', time:time+4999}))
})
test('undo expires and rejects changed, redeemed, or unrelated records', () => {
  const state = award(create(create(emptyStarJarState()), 'b'), 5)
  const undo = {type:'undo-earn', id:'a', earnRecordId:'r1', time:time+100}
  assert.throws(() => apply(state, {...undo,time:time+5000}), /超过撤销时间/)
  assert.throws(() => apply(state, {...undo,time:time-1}))
  assert.throws(() => apply(state, {...undo,id:'b'}))
  const adjusted = apply(state,{type:'adjust',id:'a',amount:1,recordId:'r2',time:time+50})
  assert.throws(() => apply(adjusted, undo), /记录已变更/)
  const other = award(state, 7, 'b', 'r3')
  assert.deepEqual(apply(other,undo).jars.map(j=>j.points),[0,7])
  const full = award(state,200,'a','r4')
  const redeemed = apply(full,{type:'redeem',id:'a',recordId:'r5',time:time+50})
  assert.throws(() => apply(redeemed,{...undo,earnRecordId:'r4'}))
})
