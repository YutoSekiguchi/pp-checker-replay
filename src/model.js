import Papa from 'papaparse'
import { uid } from './data.js'
export const labels = ['不具合を修正', '新たな不具合', '動作に変化なし', '要件外の変更', '判断を保留']
export const empty = { cases: [], annotations: [] }
export function validate(d) {
  return (
    d &&
    Array.isArray(d.cases) &&
    Array.isArray(d.annotations) &&
    d.cases.every(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        typeof r.task === 'string' &&
        typeof r.learner === 'string' &&
        Array.isArray(r.steps) &&
        r.steps.length &&
        r.steps.every(
          (s) =>
            ['id', 'code', 'feedback', 'source', 'at', 'output'].every(
              (k) => typeof s[k] === 'string',
            ) &&
            (s.order === undefined || (Number.isSafeInteger(s.order) && s.order > 0)) &&
            Array.isArray(s.tests) &&
            s.tests.every((t) => ['name', 'expected', 'actual'].every((k) => typeof t[k] === 'string')),
        ),
    ) &&
    d.annotations.every(
      (n) =>
        n &&
        typeof n.id === 'string' &&
        typeof n.step === 'string' &&
        typeof n.who === 'string' &&
        typeof n.memo === 'string' &&
        labels.includes(n.label),
    )
  )
}
const clock = (v) =>
  [0, 30, 45].map((m) => ({
    name: '3:' + String(m).padStart(2, '0'),
    expected: String(90 + m / 2),
    actual: String(v === 2 ? 90 : 90 + m / 2),
  }))
function example(id, task, learner, rows) {
  return {
    id,
    task,
    learner,
    steps: rows.map(([code, feedback, source, tests, output = ''], i) => ({
      id: id + '-' + i,
      code,
      feedback,
      source,
      tests,
      output,
      at: '10:' + String(i * 8 + 5).padStart(2, '0'),
    })),
  }
}
const expect = (a, b) => [
  { name: '底辺10、高さ4', expected: '20', actual: a },
  { name: '底辺5、高さ3', expected: '7.5', actual: b },
]
export const demo = {
  cases: [
    example('clock', 'アナログ時計の時針', 'P-018', [
      [
        'float h = hour() % 12;\nfloat m = minute();\nfloat angle = 30*h + m/2.0;\nrotate(radians(angle));',
        '分の経過に合わせて、時針を少しずつ進めてください。',
        '課題',
        clock(1),
      ],
      [
        'float h = hour() % 12;\nfloat m = minute();\nfloat angle = 30*h;\nrotate(radians(angle));',
        '時針の計算に「分」は必要ですか？',
        'TA',
        clock(2),
      ],
      [
        'float h = hour() % 12;\nfloat m = minute();\nfloat angle = 30*h + 0.5*m;\nrotate(radians(angle));',
        '3時30分には、時針は3と4の中間を指すはずです。',
        'AI',
        clock(3),
      ],
    ]),
    example('triangle', '三角形の面積', 'P-034', [
      ['int area = base * h;', '三角形の面積を求めてください。', '課題', expect('40', '15')],
      ['int area = base * h / 2;', '長方形の面積と比較しましょう。', '教員', expect('20', '7')],
      ['float area = base * h / 2.0;', '整数の割り算ではどうなりますか？', 'AI', expect('20', '7.5')],
    ]),
    example('loop', '反復と条件分岐', 'P-062', [
      [
        'for(int i=1; i<=5; i++) print(i);',
        '1から5まで順番に出力します。',
        '課題',
        [{ name: '標準出力', expected: '12345', actual: '12345' }],
      ],
      [
        'for(int i=0; i<5; i++) print(i+1);',
        '0始まりでも同じ結果にできますか？',
        'TA',
        [{ name: '標準出力', expected: '12345', actual: '12345' }],
      ],
    ]),
  ],
  annotations: [],
}
export function compareLines(a, b) {
  const x = a == null ? [] : a.split('\n'),
    y = b.split('\n')
  const out = []
  const add = (type, left, right, text) => out.push({ type, left, right, text })
  let start = 0,
    end = 0
  while (start < x.length && start < y.length && x[start] === y[start]) {
    add('same', start + 1, start + 1, x[start])
    start++
  }
  while (end < Math.min(x.length, y.length) - start && x[x.length - 1 - end] === y[y.length - 1 - end])
    end++
  let i = start,
    j = start
  const n = x.length - end,
    m = y.length - end
  if ((n - start) * (m - start) > 850000 || Math.max(n - start, m - start) > 6000) {
    while (i < n) {
      add('del', i + 1, null, x[i])
      i++
    }
    while (j < m) {
      add('add', null, j + 1, y[j])
      j++
    }
  } else {
    const dp = Array.from({ length: n - start + 1 }, () => new Uint16Array(m - start + 1))
    for (let s = n - 1; s >= start; s--)
      for (let t = m - 1; t >= start; t--)
        dp[s - start][t - start] =
          x[s] === y[t]
            ? 1 + dp[s - start + 1][t - start + 1]
            : Math.max(dp[s - start + 1][t - start], dp[s - start][t - start + 1])
    while (i < n || j < m) {
      if (i < n && j < m && x[i] === y[j]) {
        add('same', i + 1, j + 1, x[i])
        i++
        j++
      } else if (i < n && (j >= m || dp[i - start + 1][j - start] >= dp[i - start][j - start + 1])) {
        add('del', i + 1, null, x[i])
        i++
      } else {
        add('add', null, j + 1, y[j])
        j++
      }
    }
  }
  for (let k = end; k > 0; k--) add('same', x.length - k + 1, y.length - k + 1, y[y.length - k])
  return out
}
export const passed = (s) => s.tests.filter((t) => t.actual === t.expected).length
export const trend = (prev, s) => {
  if (!prev || !prev.tests.length || !s?.tests.length) return '比較不可'
  const current = new Map(s.tests.map((t) => [t.name, t]))
  const pairs = prev.tests
    .map((t) => [t, current.get(t.name)?.expected === t.expected ? current.get(t.name) : null])
    .filter((x) => x[1])
  if (!pairs.length) return '比較不可'
  const changes = pairs.map(
    ([a, b]) => Number(b.expected === b.actual) - Number(a.expected === a.actual),
  )
  return changes.includes(-1)
    ? changes.includes(1)
      ? '改善と後退'
      : '後退'
    : changes.includes(1)
      ? '改善'
      : '通過状況は同じ'
}
export const template = Papa.unparse([
  ['case_id', 'learner', 'task', 'order', 'timestamp', 'code', 'source', 'feedback', 'output', 'tests'],
  [
    'A1',
    'P-101',
    '加算',
    1,
    '10:00',
    'print(1-1);',
    '課題',
    '1と1の和を表示',
    '0',
    JSON.stringify([{ name: '出力', expected: '2', actual: '0' }]),
  ],
  [
    'A1',
    'P-101',
    '加算',
    2,
    '10:04',
    'print(1+1);',
    'TA',
    '演算子を見直す',
    '2',
    JSON.stringify([{ name: '出力', expected: '2', actual: '2' }]),
  ],
])
export function parseCases(raw) {
  const input = raw.trim()
  const csv = !input.startsWith('[')
  const parsed = csv
    ? Papa.parse(input, { header: true, skipEmptyLines: 'greedy', transformHeader: (x) => x.trim() })
    : { data: JSON.parse(input), errors: [] }
  if (parsed.errors.some((e) => e.type !== 'Delimiter'))
    throw Error('CSVの列数・引用符を確認してください。')
  if (!Array.isArray(parsed.data) || !parsed.data.length || parsed.data.length > 12000)
    throw Error('1〜12,000行のCSVまたはJSON配列を指定してください。')
  const grouped = new Map()
  for (const [i, r] of parsed.data.entries()) {
    const line = i + 1
    const learner = String(r.learner ?? r['学習者'] ?? '').trim(),
      task = String(r.task ?? r['課題'] ?? '').trim(),
      order = Number(r.order ?? r['提出回']),
      code = r.code ?? r['コード']
    if (!task || !learner || !Number.isSafeInteger(order) || order < 1 || typeof code !== 'string')
      throw Error(line + '件目の learner, task, order, code を確認してください。')
    const key = String(r.case_id || JSON.stringify([learner, task]))
    const group = grouped.get(key) || { id: uid(), learner, task, steps: [] }
    if (group.learner !== learner || task !== group.task || group.steps.some((t) => t.order === order))
      throw Error(line + '件目のケースIDまたは提出順が重複しています。')
    let tests = []
    try {
      const data = r.tests || r['テスト']
      if (data)
        tests = (typeof data === 'string' ? JSON.parse(data) : data).map((t) => {
          if (!t.name || t.expected == null || t.actual == null) throw Error()
          return { name: String(t.name), actual: String(t.actual), expected: String(t.expected) }
        })
      if (new Set(tests.map((t) => t.name)).size !== tests.length) throw Error()
    } catch {
      throw Error(line + '件目のtests列はname, expected, actualを持つ配列で指定してください。')
    }
    if (code.split('\n').length > 6000) throw Error(line + '件目のコードは6,000行以内にしてください。')
    group.steps.push({
      order,
      id: uid(),
      code: code.replace(/\r\n/g, '\n'),
      feedback: String(r.feedback ?? r['指摘'] ?? ''),
      source: String(r.source ?? r['指摘者'] ?? ''),
      output: String(r.output ?? r['出力'] ?? ''),
      at: String(r.timestamp ?? r['時刻'] ?? ''),
      tests,
    })
    grouped.set(key, group)
  }
  return Array.from(grouped.values()).map((g) => ({
    ...g,
    steps: g.steps.sort((a, b) => a.order - b.order),
  }))
}
export function transitions(cases) {
  return cases.flatMap((c) =>
    c.steps.slice(1).map((s, i) => ({ c, s, i: i + 1, trend: trend(c.steps[i], s) })),
  )
}

// A temporary regression requires the same input and reference output throughout.
export function recoveries(cases) {
  const rows = []
  for (const c of cases) {
    if (c.steps.length < 3) continue
    const ongoing = new Map()
    for (const [i, s] of c.steps.entries()) {
      const keys = new Set()
      for (const t of s.tests) {
        const key = JSON.stringify([t.name, t.expected])
        keys.add(key)
        const last = ongoing.get(key)
        if (t.actual === t.expected) {
          if (last?.failed !== undefined)
            rows.push({ c, name: t.name, start: last.start, failed: last.failed, recovered: i })
          ongoing.set(key, { start: i })
        } else if (last && last.failed === undefined) {
          last.failed = i
        }
      }
      for (const key of ongoing.keys()) if (!keys.has(key)) ongoing.delete(key)
    }
  }
  return rows
}
export function changeTable(cases, hidden = false) {
  const rows = new Map()
  for (const item of transitions(cases)) {
    const key = hidden ? '全体' : item.s.source || '指摘者の記録なし'
    if (!rows.has(key)) rows.set(key, { name: key, counts: {}, n: 0 })
    const x = rows.get(key)
    x.n++
    x.counts[item.trend] = (x.counts[item.trend] || 0) + 1
  }
  return [...rows.values()]
}

export const fields = [
  ['learner', '学習者', ['学習者ID', '匿名ID', 'learner_id', 'student_id', '識別子']],
  ['task', '課題', ['課題名', 'assignment', 'problem', 'problem_id']],
  ['order', '提出回', ['提出順', 'attempt', 'attempt_no', 'revision', 'sequence']],
  ['code', 'コード', ['提出コード', 'ソースコード', 'source_code', 'program', 'answer']],
  ['feedback', '指摘', ['コメント', 'comment', '指摘内容']],
  ['source', '指摘者', ['author', 'reviewer', '評価元']],
  ['timestamp', '時刻', ['提出時刻', '提出日時', 'date', 'submitted_at']],
  ['case_id', '事例ID', ['事例', 'ケースID']],
  ['output', '出力', ['実行結果', 'result', 'stdout']],
  ['tests', 'テスト', ['test_results', 'テスト結果']],
]
export function prepareCases(text) {
  const input = text.trim()
  if (input.startsWith('[')) return { cases: parseCases(input) }
  const parsed = Papa.parse(input, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (t) => t.trim(),
  })
  if (parsed.errors.some((e) => e.type !== 'Delimiter') || parsed.meta.renamedHeaders)
    throw Error('CSVの列数、引用符、重複した見出しを確認してください。')
  if (!parsed.data.length || parsed.data.length > 12000)
    throw Error('1〜12,000件の提出を指定してください。')
  const headers = parsed.meta.fields
  if (
    headers.length > 150 ||
    headers.some((h) => !h || ['__proto__', 'prototype', 'constructor'].includes(h))
  )
    throw Error('見出しが空か、使えない名前が含まれます。150列以内のCSVを選択してください。')
  const mapping = Object.fromEntries(
    fields.map(([key, ja, other]) => [
      key,
      [key, ja, ...other]
        .map((c) => headers.find((h) => h.toLowerCase() === c.toLowerCase()))
        .find(Boolean) || '',
    ]),
  )
  const needs =
    fields.some(
      ([key, ja], i) => (i < 4 && !mapping[key]) || (mapping[key] && ![key, ja].includes(mapping[key])),
    ) || headers.some((h) => !Object.values(mapping).includes(h))
  if (!needs) return { cases: parseCases(input) }
  return { headers, mapping, rows: parsed.data }
}
export function mapCases(rows, mapping) {
  const used = new Set()
  for (const [i, [key, label]] of fields.entries()) {
    if (!mapping[key]) {
      if (i < 4) throw Error(label + 'の列を指定してください。')
      continue
    }
    if (used.has(mapping[key])) throw Error('同じ列を複数の項目に使用できません。')
    used.add(mapping[key])
  }
  return parseCases(
    JSON.stringify(
      rows.map((row) =>
        Object.fromEntries(
          fields.filter(([key]) => mapping[key]).map(([key]) => [key, row[mapping[key]]]),
        ),
      ),
    ),
  )
}
// Ratings may come from a separate browser. Never guess when two cases have
// the same identifier, exercise and submission numbers.
export function readRatings(text, data) {
  const csv = Papa.parse(text.trim(), { header: true, skipEmptyLines: 'greedy' })
  if (
    csv.errors.length ||
    !csv.data.length ||
    csv.data.length > 50000 ||
    !['識別子', '課題', '直前の提出回', '提出回', '評価者', '分類', 'メモ'].every((k) =>
      csv.meta.fields.includes(k),
    )
  )
    throw Error('「分類結果をCSV」で書き出したファイルを指定してください。')
  const key = (student, task, a, b) => JSON.stringify([student, task, Number(a), Number(b)])
  const choices = new Map()
  for (const { c, s, i } of transitions(data.cases)) {
    const k = key(c.learner, c.task, c.steps[i - 1].order ?? i, s.order ?? i + 1)
    choices.set(k, choices.has(k) ? null : s.id)
  }
  const byPair = (a, b) => JSON.stringify([a, b])
  const current = new Map(data.annotations.map((a) => [byPair(a.step, a.who), a]))
  const notes = []
  let conflicts = 0,
    unmatched = 0,
    duplicates = 0
  for (const r of csv.data) {
    if (!r['分類']) continue
    if (!r['評価者']?.trim() || !labels.includes(r['分類']))
      throw Error('評価者名または分類が不正です。')
    const step = choices.get(key(r['識別子'], r['課題'], r['直前の提出回'], r['提出回']))
    if (!step) {
      unmatched++
      continue
    }
    const who = r['評価者'].trim(),
      memo = r['メモ'] || '',
      label = r['分類'],
      pair = byPair(step, who)
    const prior = current.get(pair)
    if (prior) {
      if (prior.memo === memo && prior.label === label) duplicates++
      else conflicts++
      continue
    }
    const note = { id: uid(), who, step, memo, label, at: new Date().toISOString() }
    current.set(pair, note)
    notes.push(note)
  }
  return { notes, unmatched, conflicts, duplicates }
}

// Highlight the different span only for one-to-one line replacements.
// Preserve the original strings. A deleted block is not necessarily related to the following block.
export function emphasizeLines(rows) {
  const output = rows.slice()
  for (let j = 0; j + 1 < rows.length; j++) {
    if (
      rows[j].type !== 'del' ||
      rows[j + 1].type !== 'add' ||
      rows[j - 1]?.type === 'del' ||
      rows[j + 2]?.type === 'add'
    )
      continue
    if (rows[j].text.length > 4000 || rows[j + 1].text.length > 4000) continue
    const a = Array.from(rows[j].text),
      b = Array.from(rows[j + 1].text)
    const len = Math.min(a.length, b.length)
    let head = 0,
      tail = 0
    while (head < len && a[head] === b[head]) head++
    while (head + tail < len && a[a.length - tail - 1] === b[b.length - tail - 1]) tail++
    if (head + tail < 2) continue
    for (const [offset, chars] of [a, b].entries()) {
      const end = chars.length - tail
      if (head === end) continue
      output[j + offset] = {
        ...rows[j + offset],
        parts: [
          chars.slice(0, head).join(''),
          chars.slice(head, end).join(''),
          chars.slice(end).join(''),
        ],
      }
    }
    j++
  }
  return output
}

// Keep the indicator, the case button and its arrow on the same submission.
// Count cases once even when the same type of change occurs several times.
export function caseCatalog(cases, items, annotated, query = '', filter = 'すべて') {
  const needle = query.trim().normalize('NFKC').toLowerCase()
  const found = new Map()
  for (const x of cases) {
    if ((x.learner + ' ' + x.task).normalize('NFKC').toLowerCase().includes(needle)) {
      found.set(x, {
        x,
        changes: [],
        done: 0,
        first: new Map([['すべて', Math.min(1, x.steps.length - 1)]]),
      })
    }
  }
  for (const t of items) {
    const row = found.get(t.c)
    if (!row) continue
    row.changes.push(t)
    if (!row.first.has(t.trend)) row.first.set(t.trend, t.i)
    if (annotated.has(t.s.id)) row.done++
    else if (!row.first.has('未分類')) row.first.set('未分類', t.i)
  }
  const counts = new Map(),
    rows = []
  for (const row of found.values()) {
    for (const type of row.first.keys()) counts.set(type, (counts.get(type) || 0) + 1)
    if (row.first.has(filter)) rows.push({ ...row, target: row.first.get(filter) })
  }
  return { counts, rows }
}
