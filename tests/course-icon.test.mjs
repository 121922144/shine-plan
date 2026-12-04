import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const load = async path => {
  const code = ts.transpileModule(readFileSync(new URL('../' + path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
}
const { resolveCourseIcon, fallbackCourseIcon } = await load('src/features/home/courseIconMap.ts')
const { courseEmoji } = await load('src/coursePresentation.ts')

test('basketball reuses the existing sports icon and fallback emoji', () => {
  const sports = resolveCourseIcon('体育')
  assert.equal(sports, '/course-icons/sports.png')
  for (const name of ['篮球', '篮球课', '篮 球', '篮球训练']) {
    assert.equal(resolveCourseIcon(name), sports)
  }
  assert.equal(courseEmoji('篮球'), courseEmoji('体育'))
  assert.equal(resolveCourseIcon('未知课程'), fallbackCourseIcon)
  assert.equal(resolveCourseIcon('美术'), '/course-icons/art.png')
})
