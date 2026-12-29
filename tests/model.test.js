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

import { prepareCases, mapCases, readRatings } from '../src/model.js'
test('column mapper suggests aliases, skips unused fields and preserves quoted line breaks', () => {
  const raw =
    'anon,assignment,attempt,program,comment,ignore\nP,Task,2,"a\nb",see,b\nP,Task,1,original,,z'
  const p = prepareCases(raw)
  const selected = { ...p.mapping, learner: 'anon' }
  assert.throws(() => mapCases(p.rows, p.mapping))
  assert.throws(() => mapCases(p.rows, { ...selected, code: 'attempt' }))
  const cases = mapCases(p.rows, selected)
  assert.equal(cases[0].steps[1].code, 'a\nb')
  assert.equal(cases[0].steps[1].feedback, 'see')
  assert.ok(prepareCases(template).cases.length)
})
test('merge new raters without overwriting or guessing between duplicate examples', () => {
  const cases = parseCases('learner,task,order,code\nP,T,3,a\nP,T,4,b')
  const csv = '識別子,課題,直前の提出回,提出回,評価者,分類,メモ\nP,T,3,4,B,不具合を修正,ok'
  const first = readRatings(csv, { ...empty, cases })
  assert.equal(first.notes.length, 1)
  const current = { cases, annotations: first.notes }
  assert.equal(readRatings(csv, current).duplicates, 1)
  assert.equal(readRatings(csv.replace('ok', 'different'), current).conflicts, 1)
  assert.equal(readRatings(csv, { ...current, cases: [...cases, ...cases] }).unmatched, 1)
})
