import {
  Shortcuts,
  useFinder,
  useEditing,
  Boundary,
  Workspace,
  Dialog,
  Btn,
  Tag,
  Heading,
  Field,
  Section,
  Blank,
  SearchBox,
  FileBtn,
  Meter,
  useKeys,
  useApp,
  required,
} from './ui'
import { useState, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { uid, localDay, download, csv, textOf, replaceBy, clamp } from './data'
import './app.css'
import { CodeView } from './CodeView'
import {
  Rewind,
  MessageSquareText,
  TestTubeDiagonal,
  RotateCcw,
  CircleCheck,
  CircleX,
  ClipboardPenLine,
  Eye,
  Library,
  ChartNoAxesCombined,
  Upload,
  EyeOff,
  StepBack,
  StepForward,
  Download,
  ArrowRight,
  Check,
  Trash2,
  ChevronRight,
} from 'lucide-react'
import {
  demo,
  empty,
  validate,
  labels,
  passed,
  trend,
  transitions,
  caseCatalog,
  template,
  recoveries,
  changeTable,
  fields,
  prepareCases,
  mapCases,
  readRatings,
} from './model'
const nav = [
  ['replay', 'リプレイ', Rewind],
  ['cases', '事例一覧', Library],
  ['report', '分析・出力', ChartNoAxesCombined],
  ['import', '取り込み', Upload],
]
const guide = [
  [
    '事例を取り込む',
    '「取り込み」のCSV見本を使い、匿名化済みの提出と、各提出の直前のコメントを対応付けます。',
  ],
  [
    '修正をたどる',
    '提出回または左右の矢印キーで切り替えます。「初回と比較」で最初からの差分も確認できます。',
  ],
  [
    '動作を見比べる',
    '同名・同じ期待値の記録済みテストを比較します。時計はデモ専用の表示で、提出コードを実行しません。',
  ],
  [
    '変更を分類する',
    '評価者ごとに変更を記録できます。指摘者を伏せて分類し、後から一致や相違を確認できます。',
  ],
]
const privacy = '取り込んだコードは実行も送信もしません。承認された匿名データのみを扱ってください。'
const tone = (t) =>
  t === '改善' ? 'green' : t === '後退' ? 'red' : t === '改善と後退' ? 'amber' : 'gray'
function Dial({ test: t }) {
  const minute = Number(t.name.split(':')[1]) * 6
  return (
    <div className="fig">
      <svg
        className="dial"
        viewBox="-75 -75 150 150"
        role="img"
        aria-label={t.name + ' 期待 ' + t.expected + '度、実測 ' + t.actual + '度'}
      >
        <circle r="73" fill="var(--paper)" stroke="var(--rim)" strokeWidth="3" />
        <circle r="60" stroke="var(--tint)" strokeWidth="1" fill="none" />
        <circle r="44" fill="var(--tint)" />
        {Array.from(
          {
            length: 60,
          },
          (_, i) => (
            <path
              key={i}
              d={i % 5 ? 'M0 -69v2' : 'M0 -69v5'}
              transform={'rotate(' + i * 6 + ')'}
              stroke="var(--muted)"
              opacity={i % 5 ? 0.35 : 1}
            />
          ),
        )}
        {[12, 3, 6, 9].map((n, i) => (
          <text
            key={n}
            x={[0, 55, 0, -55][i]}
            y={[-54, 0, 55, 0][i]}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--muted)"
            fontSize="12"
          >
            {n}
          </text>
        ))}
        <path
          d="M0 5V-48"
          transform={'rotate(' + minute + ')'}
          stroke="var(--muted)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M0 0V-37"
          transform={'rotate(' + Number(t.actual) + ')'}
          stroke="var(--accent)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M0 -5V-46"
          transform={'rotate(' + Number(t.expected) + ')'}
          stroke="var(--amber)"
          strokeDasharray="4 3"
          strokeWidth="3"
        />
        <circle r="5.5" fill="var(--fg)" stroke="var(--paper)" strokeWidth="1.5" />
      </svg>
      <div className="legend">
        <strong>{t.name}</strong>
        <span className="submitted">
          提出 <b>{t.actual}°</b>
        </span>
        <span className="expected">
          期待 <b>{t.expected}°</b>
        </span>
      </div>
    </div>
  )
}
function App() {
  const { data: d, set, page, go, notify } = useApp()
  const [id, setId] = useState(''),
    [idx, setIdx] = useState(1),
    [test, setTest] = useState(1),
    [mode, setMode] = useState('prev'),
    [blind, setBlind] = useState(false),
    [who, setWho] = useState('評価者A'),
    [file, setFile] = useState(null),
    [mapping, setMapping] = useState(null),
    [ratings, setRatings] = useState(null),
    [disagreement, setDisagreement] = useState(false),
    [q, setQ] = useState(''),
    [filter, setFilter] = useState('すべて'),
    [limit, setLimit] = useState(30),
    [label, setLabel] = useState(''),
    [memo, setMemo] = useState(''),
    [name, setName] = useState(false),
    [changesOnly, setChangesOnly] = useState(false)
  const c = d.cases.find((x) => x.id === id) || d.cases[0]
  const i = c ? clamp(idx, 0, c.steps.length - 1) : 0
  const s = c?.steps[i],
    before = c?.steps[i - 1],
    against = mode === 'first' ? c?.steps[0] : before,
    view = s?.tests[test] || s?.tests[0]
  const previousTest =
    i && view ? before?.tests.find((t) => t.name === view.name && t.expected === view.expected) : null
  const items = useMemo(() => transitions(d.cases), [d.cases])
  const rescued = useMemo(() => recoveries(d.cases), [d.cases])
  const temporary = rescued.filter((r) => r.c.id === c?.id)
  const historyByStep = useMemo(() => {
    const map = new Map()
    for (const note of d.annotations) {
      if (!map.has(note.step)) map.set(note.step, [])
      map.get(note.step).push(note)
    }
    return map
  }, [d.annotations])
  const mine = d.annotations.find((a) => a.step === s?.id && a.who === who)
  const dirty = label !== (mine?.label || '') || memo !== (mine?.memo || '')
  useEffect(() => {
    setLabel(mine?.label || '')
    setMemo(mine?.memo || '')
  }, [s?.id, mine, who])
  useEffect(() => {
    if (page !== 'replay') return
    const el = document.querySelector('.versions [aria-pressed=true]')
    if (!el) return
    const group = el.parentElement
    const r = el.getBoundingClientRect(),
      box = group.getBoundingClientRect()
    if (r.left < box.left || r.right > box.right)
      group.scrollLeft += r.left - box.left + (r.width - box.width) / 2
  }, [s?.id, page])
  const confirmChange = () => !dirty || confirm('未保存の分類を破棄して移動しますか？')
  function pick(row, num = 1, override = false) {
    if (page === 'replay' && row.id === c?.id && clamp(num, 0, row.steps.length - 1) === i && !override)
      return true
    if (override || confirmChange()) {
      const target = clamp(num, 0, row.steps.length - 1)
      const newTest =
        row.id === c?.id && view
          ? row.steps[target].tests.findIndex(
              (t) => t.name === view.name && t.expected === view.expected,
            )
          : -1
      setTest(newTest >= 0 ? newTest : 0)
      setId(row.id)
      setIdx(target)
      if (page !== 'replay') go('replay')
      return true
    }
  }
  useKeys((e) => {
    if (page === 'replay' && c && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      pick(c, i + (e.key === 'ArrowRight' ? 1 : -1))
    }
  })
  useEditing(dirty, '分類メモがまだ保存されていません。')
  const change = trend(before, s)
  const annotated = new Set(d.annotations.filter((a) => a.who === who).map((a) => a.step))
  const next = items.find((t) => t.s.id !== s?.id && !annotated.has(t.s.id))
  function annotate(jump = false) {
    if (!label || !i) return
    const entry = {
      who,
      label,
      memo: memo.trim(),
      id: mine?.id || uid(),
      step: s.id,
      at: new Date().toISOString(),
    }
    set({
      ...d,
      annotations: replaceBy(d.annotations, entry),
    })
    notify('分類を記録しました')
    if (jump && next) pick(next.c, next.i, true)
  }
  const importInput = (dropOnly = false) => (
    <FileBtn
      variant="primary"
      dropOnly={dropOnly}
      accept=".csv,.json,.tsv"
      onFile={async (f) => {
        setFile(null)
        const result = prepareCases(await textOf(f, 16))
        if (result.cases) setFile(result.cases)
        else setMapping(result)
        if (dropOnly) go('import')
      }}
    >
      {dropOnly ? '提出履歴' : 'ファイルを選ぶ'}
    </FileBtn>
  )
  const importBtn = (
    <Btn variant="primary" icon={Upload} onClick={() => go('import')}>
      取り込み
    </Btn>
  )
  const nothing = (
    <Section>
      <Blank
        icon={Library}
        welcome
        title="提出履歴を取り込んでください"
        note="CSV見本を使って、まず1課題から試せます。"
      >
        {importBtn}
      </Blank>
    </Section>
  )
  const exportCsv = () => {
    const rows = [
      [
        '識別子',
        '課題',
        '直前の提出回',
        '提出回',
        '指摘者',
        '共通テストの変化',
        '通過数',
        'テスト数',
        '評価者',
        '分類',
        'メモ',
      ],
    ]
    for (const { c, s, i, trend } of items) {
      const notes = historyByStep.get(s.id) || []
      for (const n of notes.length ? notes : [null])
        rows.push([
          c.learner,
          c.task,
          c.steps[i - 1].order ?? i,
          s.order ?? i + 1,
          blind ? '非表示' : s.source,
          trend,
          passed(s),
          s.tests.length,
          n?.who,
          n?.label,
          n?.memo,
        ])
    }
    csv('replay-' + localDay() + '.csv', rows)
  }
  const catalog = page === 'cases' ? caseCatalog(d.cases, items, annotated, q, filter) : null
  useEffect(() => setLimit(30), [q, filter, who])
  const clearCases = () => {
    setFilter('すべて')
    setQ('')
  }
  const multi = items
    .map((t) => ({
      ...t,
      notes: historyByStep.get(t.s.id) || [],
    }))
    .filter((t) => t.notes.length > 1)
  const agreed = multi.filter((t) => new Set(t.notes.map((n) => n.label)).size === 1)
  const disputed = multi.filter((t) => new Set(t.notes.map((n) => n.label)).size > 1)
  const present = disagreement ? disputed : multi
  useFinder(() =>
    d.cases.map((c) => ({
      label: c.learner + ' ・ ' + c.task,
      type: '事例',
      text: c.steps.map((s) => s.feedback).join(' '),
      action: () => pick(c),
    })),
  )
  return (
    <>
      <Shortcuts
        title="提出事例"
        icon={Library}
        items={d.cases.slice(0, 4).map((t) => ({
          label: t.learner + '　' + t.task,
          selected: t === c && page === 'replay',
          action: () => pick(t),
        }))}
        more={() => go('cases')}
      />
      {['replay', 'cases'].includes(page) && importInput(true)}
      {page === 'replay' && (
        <>
          <Heading
            title="提出リプレイ"
            note={
              <span className="replay-tip">
                提出を選んでコードとテスト結果の変化を確認します。
                <span>
                  <kbd>←</kbd> <kbd>→</kbd> 提出を移動
                </span>
              </span>
            }
          >
            {s && (
              <>
                <Btn icon={blind ? Eye : EyeOff} aria-pressed={blind} onClick={() => setBlind(!blind)}>
                  {blind ? '指摘者を表示' : '指摘者を隠す'}
                </Btn>
                {importBtn}
              </>
            )}
          </Heading>
          {!s ? (
            nothing
          ) : (
            <div className="stack replay-board">
              <section className="panel submissions" aria-label="比較する提出">
                <div className="between case-nav">
                  <select
                    style={{
                      maxWidth: '100%',
                    }}
                    aria-label="事例を選択"
                    value={c.id}
                    onChange={(e) => pick(d.cases.find((x) => x.id === e.target.value))}
                  >
                    {d.cases.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.learner}　{x.task}
                      </option>
                    ))}
                  </select>
                  <div className="row tight step-actions">
                    <Btn
                      title="前へ"
                      aria-label="前へ"
                      icon={StepBack}
                      variant="small"
                      disabled={!i}
                      onClick={() => pick(c, i - 1)}
                    >
                      <span>前へ</span>
                    </Btn>
                    <small>
                      {i + 1} / {c.steps.length}
                    </small>
                    <Btn
                      title="次へ"
                      aria-label="次へ"
                      variant="small"
                      disabled={i + 1 >= c.steps.length}
                      onClick={() => pick(c, i + 1)}
                    >
                      <span>次へ</span>
                      <StepForward size={15} />
                    </Btn>
                  </div>
                </div>
                <div className="versions" role="group" aria-label="提出履歴">
                  {c.steps.map((v, j) => (
                    <button
                      key={v.id}
                      className={
                        'submission' +
                        (!v.tests.length
                          ? ' not-tested'
                          : passed(v) === v.tests.length
                            ? ' passed'
                            : ' partial')
                      }
                      aria-pressed={j === i}
                      onClick={() => pick(c, j)}
                    >
                      <span className="timeline-dot" aria-hidden />
                      <div className="between">
                        <b>
                          {v.order && v.order !== j + 1
                            ? v.order + '回目'
                            : j === 0
                              ? '初回'
                              : j === c.steps.length - 1
                                ? '最終'
                                : (v.order || j + 1) + '回目'}
                        </b>
                        {annotated.has(v.id) && (
                          <Check size={14} className="green" aria-label="分類済み" />
                        )}
                        <small>{v.at}</small>
                      </div>
                      <span className="step-score">
                        {v.tests.length ? (
                          <>
                            <strong>
                              {passed(v)} / {v.tests.length} 通過
                            </strong>
                            <span aria-hidden className="step-meter">
                              {v.tests.length <= 24 ? (
                                v.tests.map((t, k) => (
                                  <i className={t.actual === t.expected ? 'ok' : 'fail'} key={k} />
                                ))
                              ) : (
                                <>
                                  <i className="ok" style={{ flex: passed(v) }} />
                                  <i className="fail" style={{ flex: v.tests.length - passed(v) }} />
                                </>
                              )}
                            </span>
                          </>
                        ) : (
                          <small>テスト記録なし</small>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                {temporary.length > 0 && (
                  <div className="between restore-test">
                    <p className="grow">
                      <RotateCcw size={15} /> 不一致の後に回復したテスト <b>{temporary.length}件</b>{' '}
                      <span>
                        {temporary
                          .slice(0, 4)
                          .map((r) => r.name)
                          .join('、')}
                        {temporary.length > 4 ? ' ほか' : ''}
                      </span>
                    </p>
                    <Btn
                      variant="small"
                      onClick={() => {
                        const t = temporary[0]
                        if (pick(c, t.failed))
                          setTest(c.steps[t.failed].tests.findIndex((k) => k.name === t.name))
                      }}
                    >
                      最初の変化へ
                    </Btn>
                  </div>
                )}
              </section>
              <div className="rep-grid">
                <div className="stack">
                  <Section
                    className="comment-card"
                    title={
                      <span className="row tight">
                        <MessageSquareText size={17} />
                        {i ? '直前のフィードバック' : '初回の課題・補足'}
                      </span>
                    }
                    actions={!blind && s.source && <Tag>{s.source}</Tag>}
                  >
                    <p className="axis pre">{s.feedback || '記録なし'}</p>
                  </Section>
                  <CodeView
                    step={s}
                    position={i}
                    base={against}
                    mode={mode}
                    setMode={setMode}
                    changesOnly={changesOnly}
                    setChangesOnly={setChangesOnly}
                  />
                  <Section
                    title={
                      <span className="row tight">
                        <ClipboardPenLine size={17} />
                        変更の分類
                      </span>
                    }
                    className="classify"
                    actions={
                      <Btn variant="small" onClick={() => setName(true)}>
                        {who} を変更
                      </Btn>
                    }
                  >
                    {i ? (
                      <div className="stack compact">
                        <div className="row tight">
                          {labels.map((l) => (
                            <Btn
                              key={l}
                              variant="small"
                              aria-pressed={l === label}
                              onClick={() => setLabel(l)}
                            >
                              {l}
                            </Btn>
                          ))}
                        </div>
                        <textarea
                          aria-label="判断の根拠"
                          placeholder="分類の根拠、要件や確認したテストなど"
                          value={memo}
                          onChange={(e) => setMemo(e.target.value)}
                        />
                        <div className="between">
                          <small>
                            {dirty ? '未保存' : mine ? '記録済み' : '直前の提出と比較'} ・{' '}
                            {annotated.size}/{items.length}件
                          </small>
                          <div className="row tight">
                            <Btn disabled={!label || !dirty} onClick={() => annotate()}>
                              保存
                            </Btn>
                            {next ? (
                              <Btn variant="primary" disabled={!label} onClick={() => annotate(true)}>
                                保存して次へ
                                <ArrowRight size={15} />
                              </Btn>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="muted">
                        初回の提出は比較の基準です。2回目以降を選ぶと分類できます。
                      </p>
                    )}
                  </Section>
                </div>
                <Section
                  className="results"
                  title={
                    <span className="row tight">
                      <TestTubeDiagonal size={17} />
                      テスト結果
                    </span>
                  }
                  actions={i ? <Tag tone={tone(change)}>{change}</Tag> : null}
                >
                  <div className="stack compact">
                    {c.id === 'clock' && view && <Dial test={view} />}
                    {previousTest && (
                      <div className="compare-output" aria-live="polite">
                        <b className="test-label">{view.name}</b>
                        <div className="test-pair">
                          <div>
                            <small>前回</small>
                            <p className="pre">{previousTest.actual}</p>
                          </div>
                          <ArrowRight size={17} />
                          <div className={view.actual === view.expected ? 'green' : 'red'}>
                            <small>今回</small>
                            <p className="pre">{view.actual}</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {s.output && (
                      <pre className="fig" tabIndex={0}>
                        {s.output}
                      </pre>
                    )}
                    {s.tests.map((t, k) => (
                      <button
                        className="run-test"
                        key={k}
                        aria-pressed={view === t}
                        onClick={() => setTest(k)}
                      >
                        {t.actual === t.expected ? (
                          <CircleCheck size={17} className="green" />
                        ) : (
                          <CircleX size={17} className="red" />
                        )}
                        <div className="grow">
                          <b>{t.name}</b>
                          <div className="mono">
                            期待 {t.expected} ・ 提出 {t.actual}
                          </div>
                        </div>
                        <Tag tone={t.actual === t.expected ? 'green' : 'red'}>
                          {t.actual === t.expected ? '一致' : '不一致'}
                        </Tag>
                      </button>
                    ))}
                    {!s.tests.length && <p className="muted">記録されたテストはありません。</p>}
                    <small>
                      提出時点の記録です。前回と同じ名前・期待値のテストだけで変化を判定します。コメントとの因果関係は判断しません。
                    </small>
                  </div>
                </Section>
              </div>
            </div>
          )}
        </>
      )}
      {page === 'cases' && (
        <>
          <Heading title="事例一覧" note={d.cases.length + ' 事例　・　' + items.length + ' 回の修正'}>
            {importBtn}
          </Heading>
          <div className="stack">
            <div className="case-summary" role="group" aria-label="該当する事例数">
              {['すべて', '未分類', '後退', '改善'].map((type) => (
                <button
                  key={type}
                  aria-pressed={filter === type}
                  className={'case-stat ' + tone(type)}
                  onClick={() => setFilter(filter === type ? 'すべて' : type)}
                >
                  <span>{type}</span>
                  <span>
                    <b>{catalog.counts.get(type) || 0}</b> 事例
                  </span>
                </button>
              ))}
            </div>
            <Section className="stack">
              <div className="row">
                <SearchBox value={q} set={setQ} placeholder="識別子・課題名で検索" />
                <select
                  aria-label="変化で絞り込み"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {['すべて', '未分類', '後退', '改善', '改善と後退', '通過状況は同じ', '比較不可'].map(
                    (t) => (
                      <option key={t}>{t}</option>
                    ),
                  )}
                </select>
              </div>
              <div className="between">
                <div className="row tight">
                  <b aria-live="polite">{catalog.rows.length} 事例</b>
                  {(filter !== 'すべて' || q) && (
                    <Btn variant="ghost small" onClick={clearCases}>
                      条件をクリア
                    </Btn>
                  )}
                </div>
                <Btn variant="small" onClick={() => setName(true)}>
                  {who} を変更
                </Btn>
              </div>
              {catalog.rows.length ? (
                <div className="case-list">
                  {catalog.rows.slice(0, limit).map(({ x, changes, target, done }) => (
                    <div className="case-entry" key={x.id}>
                      <button className="case-title" onClick={() => pick(x, target)}>
                        <small>
                          {x.learner} ・ {x.steps.length}回提出
                        </small>
                        <b>{x.task}</b>
                      </button>
                      <div className="case-path">
                        {changes.length === 0 && <small>初回の提出のみ</small>}
                        {changes
                          .slice(Math.max(0, target - 4), Math.max(0, target - 4) + 5)
                          .map(({ s, i, trend: desc }) => (
                            <button
                              key={s.id}
                              className={filter !== 'すべて' && target === i ? 'matched' : ''}
                              aria-label={
                                x.learner +
                                ' ' +
                                (s.order ?? i + 1) +
                                '回目の提出 ' +
                                desc +
                                (annotated.has(s.id) ? ' 分類済み' : ' 未分類')
                              }
                              title={(s.order ?? i + 1) + '回目の提出を開く'}
                              onClick={() => pick(x, i)}
                            >
                              <Tag tone={tone(desc)}>
                                <span>{s.order ?? i + 1}回目</span> {desc}
                                {annotated.has(s.id) && <Check size={13} />}
                              </Tag>
                            </button>
                          ))}
                        {changes.length > 5 && <small>ほか{changes.length - 5}回</small>}
                      </div>
                      <div className="case-complete">
                        {changes.length > 0 && (
                          <>
                            <small>
                              分類済み　{done}/{changes.length}
                            </small>
                            <Meter
                              value={done}
                              max={changes.length}
                              label={x.learner + 'の分類済み件数'}
                            />
                          </>
                        )}
                      </div>
                      <div className="row tight nowrap case-actions">
                        <Btn
                          aria-label="事例を開く"
                          title={(x.steps[target].order ?? target + 1) + '回目の提出を開く'}
                          icon={ChevronRight}
                          onClick={() => pick(x, target)}
                        />
                        <Btn
                          variant="icon ghost"
                          aria-label="事例を削除"
                          icon={Trash2}
                          onClick={() => {
                            if (confirm('この事例の提出と分類を削除しますか？')) {
                              const ids = new Set(x.steps.map((t) => t.id))
                              set({
                                cases: d.cases.filter((r) => r.id !== x.id),
                                annotations: d.annotations.filter((a) => !ids.has(a.step)),
                              })
                              if (x.id === c?.id) {
                                setId('')
                                setIdx(1)
                              }
                            }
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  {catalog.rows.length > limit && (
                    <Btn onClick={() => setLimit(limit + 30)}>
                      さらに{Math.min(catalog.rows.length - limit, 30)}事例を表示
                    </Btn>
                  )}
                </div>
              ) : d.cases.length ? (
                <Blank icon={Library} title="該当する事例がありません">
                  <Btn onClick={clearCases}>すべての事例を表示</Btn>
                </Blank>
              ) : (
                <Blank
                  icon={Library}
                  title="事例を取り込みましょう"
                  note="CSV・JSONの見本も利用できます。"
                >
                  {importBtn}
                </Blank>
              )}
            </Section>
          </div>
        </>
      )}
      {page === 'report' && (
        <>
          <Heading title="修正の分析" note="隣り合う提出の組を1件として集計します。">
            <FileBtn
              accept=".csv"
              disabled={!items.length}
              onFile={async (f) => setRatings(readRatings(await textOf(f, 16), d))}
            >
              他の評価者のCSV
            </FileBtn>
            <Btn icon={Download} variant="primary" disabled={!items.length} onClick={exportCsv}>
              分類結果をCSV
            </Btn>
          </Heading>
          <div className="stack">
            <div className="grid3">
              {[
                ['比較対象', items.length + '件'],
                ['分類済み（' + who + '）', annotated.size + '件'],
                [
                  '全評価者が一致',
                  multi.length ? agreed.length + ' / ' + multi.length + '件' : '複数評価なし',
                ],
              ].map(([title, value]) => (
                <Section key={title}>
                  <small>{title}</small>
                  <div className="rep-metric">{value}</div>
                </Section>
              ))}
            </div>
            <div className="grid2">
              <Section title="共通テストの変化">
                <div className="stack">
                  {['改善', '後退', '改善と後退', '通過状況は同じ', '比較不可'].map((l) => {
                    const n = items.filter((t) => t.trend === l).length
                    return (
                      <div key={l}>
                        <div className="between">
                          <Tag tone={tone(l)}>{l}</Tag>
                          <b>{n}件</b>
                        </div>
                        <Meter value={n} max={items.length} label={l} />
                      </div>
                    )
                  })}
                </div>
              </Section>
              <Section title={'分類内訳 ・ ' + who}>
                <div className="list">
                  {labels.map((l) => (
                    <div className="between" key={l}>
                      {l}
                      <b>{d.annotations.filter((a) => a.who === who && a.label === l).length}件</b>
                    </div>
                  ))}
                </div>
              </Section>
            </div>
            <Section
              title="一致から不一致を経て、再び一致したテスト"
              actions={<Tag>{rescued.length} 件</Tag>}
            >
              <div className="list">
                {!rescued.length && (
                  <p className="muted">同じテストと期待値が3回以上続く記録で検出します。</p>
                )}
                {rescued.slice(0, 120).map((t, j) => (
                  <div className="between" key={j}>
                    <div>
                      <b>
                        {t.c.learner}　{t.c.task}
                      </b>
                      <p className="muted">
                        {t.name}　{t.c.steps[t.start].order ?? t.start + 1}回目 ○ →{' '}
                        {t.c.steps[t.failed].order ?? t.failed + 1}回目 × →{' '}
                        {t.c.steps[t.recovered].order ?? t.recovered + 1}回目 ○
                      </p>
                    </div>
                    <Btn
                      onClick={() => {
                        if (pick(t.c, t.failed))
                          setTest(t.c.steps[t.failed].tests.findIndex((x) => x.name === t.name))
                      }}
                    >
                      変化を開く
                    </Btn>
                  </div>
                ))}
              </div>
              {rescued.length > 120 && <small>先頭120件を表示</small>}
            </Section>
            <Section title="直前のフィードバック別の変化">
              <div className="scroller" tabIndex={0} role="region" aria-label="指摘者別の比較表">
                <table>
                  <thead>
                    <tr>
                      {['指摘者', '比較数', '改善', '後退', '両方', '同じ', '比較不可'].map((v) => (
                        <th key={v}>{v}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {changeTable(d.cases, blind).map((x) => (
                      <tr key={x.name}>
                        <td>{x.name}</td>
                        <td>{x.n}</td>
                        {['改善', '後退', '改善と後退', '通過状況は同じ', '比較不可'].map((t) => (
                          <td key={t}>{x.counts[t] || 0}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <small>同一のテストに対する通過状況の比較です。因果や指導者の優劣は示しません。</small>
            </Section>
            <Section
              title="複数人で評価した変更"
              actions={
                <label className="check">
                  <input
                    type="checkbox"
                    checked={disagreement}
                    onChange={(e) => setDisagreement(e.target.checked)}
                  />
                  意見が異なる箇所のみ（{disputed.length}件）
                </label>
              }
            >
              {disagreement && multi.length > 0 && !disputed.length && (
                <small>評価が異なる箇所はありません。</small>
              )}
              <div className="list">
                {present.map((t) => (
                  <div className="between" key={t.s.id}>
                    <span>
                      {t.c.learner} ・ {t.c.task} （{t.s.order ?? t.i + 1}回目）
                    </span>
                    <div className="row">
                      {t.notes.map((n) => (
                        <Tag key={n.id}>
                          {n.who} ・ {n.label}
                        </Tag>
                      ))}
                      <Btn onClick={() => pick(t.c, t.i)}>確認</Btn>
                    </div>
                  </div>
                ))}
                {!multi.length && (
                  <p className="muted">
                    リプレイの「評価者を変更」から別の名前で同じ修正を分類すると、ここに並びます。
                  </p>
                )}
              </div>
            </Section>
          </div>
        </>
      )}
      {page === 'import' && (
        <>
          <Heading title="提出履歴の取り込み" note="匿名化した1提出1行の記録を端末内で読み込みます。" />
          <div className="grid2">
            <Section className="stack" title="CSV / JSON">
              <p>同じ識別子・課題の提出を順番に並べます。既存の事例は残ります。</p>
              <Btn
                icon={Download}
                onClick={() => download('replay-example.csv', '\uFEFF' + template, 'text/csv')}
              >
                CSV見本をダウンロード
              </Btn>
              {importInput()}
              <small>列名が見本と違うCSV・TSVは、ファイルを選んだ後に列の対応を指定できます。</small>
              {file && (
                <div className="notice stack compact">
                  <strong>
                    {file.length}事例 ・ {file.reduce((n, c) => n + c.steps.length, 0)}提出
                  </strong>
                  {file.slice(0, 5).map((r) => (
                    <p key={r.id}>
                      {r.learner} ／ {r.task}（{r.steps.length}件）
                    </p>
                  ))}
                  <Btn
                    variant="primary"
                    onClick={() => {
                      if (!confirmChange()) return
                      set({
                        ...d,
                        cases: [...file, ...d.cases],
                      })
                      setId(file[0].id)
                      setIdx(1)
                      setFile(null)
                      go('replay')
                      notify('取り込みました')
                    }}
                  >
                    内容を確認して追加
                  </Btn>
                </div>
              )}
              <small>UTF-8、最大16 MB、12,000行。許可を得た匿名の記録だけを選択してください。</small>
            </Section>
            <Section title="列の意味">
              <div className="list">
                {[
                  ['learner', '匿名の学習者ID'],
                  ['task', '課題名'],
                  ['order', '1以上の提出順（整数）'],
                  ['code', '提出したコード本文'],
                  ['case_id / timestamp', '任意。事例ID・時刻'],
                  ['source / feedback', '任意。直前の指摘者・コメント'],
                  ['output', '任意。実行結果のテキスト'],
                  ['tests', '任意。name, expected, actual を持つJSON配列'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <code>{k}</code>
                    <p className="muted">{v}</p>
                  </div>
                ))}
              </div>
            </Section>
          </div>
        </>
      )}
      {mapping && (
        <Dialog
          title="提出データの列を対応付ける"
          wide
          close={() => setMapping(null)}
          save="プレビュー"
          submit={(fd) => {
            const result = mapCases(mapping.rows, Object.fromEntries(fd))
            setFile(result)
            setMapping(null)
          }}
        >
          <p>
            {mapping.rows.length}
            行を検出。学習者、課題、提出回、コードは必須です。使わない列は取り込みません。
          </p>
          <div className="grid2">
            {fields.map(([key, label], idx) => (
              <Field key={key} label={label + (idx < 4 ? '（必須）' : '')}>
                <select name={key} required={idx < 4} defaultValue={mapping.mapping[key]}>
                  <option value="">{idx < 4 ? '列を選択' : '使わない'}</option>
                  {mapping.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </div>
          <small>
            同じ課題で提出回が重なるときは事例IDも割り当ててください。テストはJSON配列の列のみ指定できます。
          </small>
        </Dialog>
      )}
      {ratings && (
        <Dialog
          title="分類結果を照合"
          close={() => setRatings(null)}
          save="新しい分類を追加"
          disabled={!ratings.notes.length}
          submit={() => {
            set({
              ...d,
              annotations: [...d.annotations, ...ratings.notes],
            })
            setRatings(null)
            notify(ratings.notes.length + '件の分類を追加しました')
          }}
        >
          <div className="notice">
            <b>追加できる分類　{ratings.notes.length}件</b>
            <p>評価者　{[...new Set(ratings.notes.map((n) => n.who))].join('、') || 'なし'}</p>
          </div>
          <p>
            同じ分類 {ratings.duplicates}件 ・ 同じ評価者の競合 {ratings.conflicts}件 ・
            提出を特定できないもの {ratings.unmatched}件は追加しません。
          </p>
          <small>
            匿名ID、課題名、前後の提出回を照合しています。別の調査で同じIDを使っていないか確認してください。登録済みの分類は保持します。
          </small>
        </Dialog>
      )}
      {name && (
        <Dialog
          title="評価者を変更"
          close={() => setName(false)}
          submit={(fd) => {
            if (confirmChange()) {
              setWho(required(fd.get('who')))
              setName(false)
            }
          }}
        >
          <Field label="評価者の仮名">
            <input list="reviewers" defaultValue={who} name="who" maxLength={48} required />
          </Field>
          <datalist id="reviewers">
            {[...new Set(['評価者A', '評価者B', ...d.annotations.map((a) => a.who)])].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
          <small>同じブラウザで別々に記録します。アカウント認証やアクセス制限はありません。</small>
        </Dialog>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(
  <Boundary>
    <Workspace
      {...{
        App,
        demo,
        empty,
        validate,
        nav,
        guide,
        privacy,
      }}
    />
  </Boundary>,
)
