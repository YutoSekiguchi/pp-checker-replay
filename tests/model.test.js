import test from 'node:test'
import assert from 'node:assert/strict'
import {
  demo,
  empty,
  validate,
  template,
  parseCases,
  transitions,
  trend,
  compareLines,
} from '../src/model.js'
test('demo and empty', () => {
  assert.ok(validate(demo))
  assert.ok(validate(empty))
  assert.deepEqual(
    transitions(demo.cases)
      .slice(0, 2)
      .map((x) => x.trend),
    ['後退', '改善'],
  )
})
test('sample imports', () => {
  const cases = parseCases(template)
  assert.equal(cases.length, 1)
  assert.equal(cases[0].steps[1].tests[0].actual, '2')
  assert.ok(validate({ ...empty, cases }))
})
test('skip changed tests', () => {
  const t = { tests: [{ name: 'a', expected: '1', actual: '1' }] }
  assert.equal(trend(t, { tests: [{ name: 'a', expected: '2', actual: '1' }] }), '比較不可')
})
test('order unique within case', () => {
  assert.throws(() => parseCases('learner,task,code,order\na,b,c,1\na,b,d,1'))
  assert.throws(() => parseCases('not-a-case'))
})
test('diff round trip including blank lines', () => {
  for (const [a, b] of [
    ['a\n\nc', 'a\nb\nc'],
    ['a\nb', 'b\nc'],
    ['', 'x'],
    ['a', 'a'],
    ['a\nb\nc', 'a\nc'],
  ]) {
    const r = compareLines(a, b)
    assert.equal(
      r
        .filter((l) => l.type !== 'add')
        .map((l) => l.text)
        .join('\n'),
      a,
    )
    assert.equal(
      r
        .filter((l) => l.type !== 'del')
        .map((l) => l.text)
        .join('\n'),
      b,
    )
  }
})
import { recoveries, changeTable } from '../src/model.js'
test('detect only uninterrupted recoveries', () => {
  const c = demo.cases[0]
  assert.equal(recoveries([c]).length, 2)
  assert.equal(
    recoveries([{ ...c, steps: [c.steps[0], c.steps[1], { ...c.steps[2], tests: [] }, c.steps[2]] }])
      .length,
    0,
  )
})
test('hide evaluator labels in grouped analysis', () => {
  const r = changeTable(demo.cases, true)
  assert.equal(r.length, 1)
  assert.equal(r[0].n, 5)
})
