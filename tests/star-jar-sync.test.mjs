import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const code = ts.transpileModule(readFileSync(new URL('../src/features/starJarSyncModel.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { decideStarJarSync: decide } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
const state = points => ({version:1,jars:[{id:'a',name:'日常表现',reward:'公园',target:200,points}],records:[],tasks:{}})
const empty = {version:1,jars:[],records:[],tasks:{}}
const local = (s,b=null,r=null) => ({state:s,baseRevision:r,baseSerialized:b===null?null:JSON.stringify(b)})
const remote = (s,r=null) => ({state:s,revision:r,backedUpAt:null})
test('migrates account local data, restores on new device, detects conflicts', () => {
  assert.equal(decide(local(state(5)),remote(null)),'push')
  assert.equal(decide(local(empty),remote(state(5),1)),'pull')
  assert.equal(decide(local(state(5)),remote(state(5),1)),'equal')
  assert.equal(decide(local(state(5)),remote(state(9),1)),'conflict')
  assert.equal(decide(local(state(5),state(5),1),remote(state(9),2)),'pull')
  assert.equal(decide(local(state(8),state(5),1),remote(state(5),1)),'push')
  assert.equal(decide(local(state(8),state(5),1),remote(state(9),2)),'conflict')
  assert.equal(decide(local(empty,state(5),1),remote(state(5),1)),'push')
  assert.equal(decide(local(state(5),state(5),1),remote(null)),'conflict')
  assert.equal(decide(local(state(8),state(5),1),remote(state(5),2)),'conflict')
})
