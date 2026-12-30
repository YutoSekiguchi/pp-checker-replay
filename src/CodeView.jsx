import { useMemo, useState } from 'react'
import { CodeXml, Maximize2, WrapText, ArrowDownToLine } from 'lucide-react'
import { Btn, Tag, Dialog, Switches } from './ui'
import { compareLines, emphasizeLines } from './model'

// Read-only plain text. The browser never interprets code or imported strings as markup.
export function CodeView({ step, position, base, mode, setMode, changesOnly, setChangesOnly }) {
  const [wide, setWide] = useState(false)
  const [wrap, setWrap] = useState(true)
  const comparing = position > 0 && mode !== 'plain'
  const rows = useMemo(
    () => (comparing ? emphasizeLines(compareLines(base?.code, step.code)) : []),
    [comparing, base, step],
  )
  const changed = rows.filter((l) => l.type !== 'same')
  const additions = changed.filter((l) => l.type === 'add').length
  const lines = changesOnly ? changed : rows
  const heading = position ? 'コードの変更' : '初回のコード'
  function gotoChange(e) {
    const box = e.currentTarget.closest('.code-content').querySelector('.diff')
    const line = box?.querySelector('.del,.add')
    if (!line) return
    box.scrollTop = Math.max(0, line.offsetTop - box.clientHeight * 0.28)
    box.focus({ preventScroll: true })
  }
  function body(full) {
    return (
      <div className="code-content">
        <div className="between code-switch">
          {!full && (
            <h2 className="row tight">
              <CodeXml size={18} />
              {heading}
            </h2>
          )}
          {!!position && (
            <Switches
              value={mode}
              set={setMode}
              items={[
                ['prev', '前回と比較'],
                ['first', '初回と比較'],
                ['plain', '全コード'],
              ]}
            />
          )}
        </div>
        <div className="between review-options">
          {comparing ? (
            <div className="row tight">
              <Tag tone="green">追加 {additions}</Tag>
              <Tag tone="red">削除 {changed.length - additions}</Tag>
              <label className="check">
                <input
                  type="checkbox"
                  checked={changesOnly}
                  onChange={(e) => setChangesOnly(e.target.checked)}
                />
                変更行だけを表示
              </label>
            </div>
          ) : (
            <small>提出コード ・ {step.code ? step.code.split('\n').length : 0}行</small>
          )}
          <div className="row tight">
            {comparing && !changesOnly && changed.length > 0 && rows.length > 12 && (
              <Btn
                variant="ghost icon"
                icon={ArrowDownToLine}
                onClick={gotoChange}
                title="最初の変更行へ"
                aria-label="最初の変更行へ"
              />
            )}
            <Btn
              variant="ghost icon"
              icon={WrapText}
              title="行の折り返し"
              aria-label="行の折り返し"
              aria-pressed={wrap}
              onClick={() => setWrap(!wrap)}
            />
            {!full && (
              <Btn
                variant="ghost icon"
                icon={Maximize2}
                title="コードを拡大"
                aria-label="コードを拡大"
                onClick={() => setWide(true)}
              />
            )}
          </div>
        </div>
        {comparing ? (
          <>
            {changed.length === 0 && <p className="muted">変更はありません</p>}
            {lines.length > 0 && (
              <div
                key={step.id + mode + changesOnly}
                className={'diff' + (wrap ? '' : ' no-wrap')}
                tabIndex={0}
                role="region"
                aria-label="コードの差分"
              >
                <div className="diff-rows">
                  {lines.map((l, j) => (
                    <div key={j} className={l.type}>
                      <span className="ln">{l.left}</span>
                      <span className="ln">{l.right}</span>
                      <span className="diff-sign">
                        {l.type === 'add' ? '+' : l.type === 'del' ? '−' : ''}
                      </span>
                      <code>
                        {l.parts ? (
                          <>
                            {l.parts[0]}
                            <mark>{l.parts[1]}</mark>
                            {l.parts[2]}
                          </>
                        ) : (
                          l.text
                        )}
                      </code>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {lines.length > 0 && <small className="code-hint">左が変更前、右が変更後の行番号</small>}
          </>
        ) : (
          <pre tabIndex={0} className={'diff plain' + (wrap ? '' : ' no-wrap')} key={step.id}>
            {step.code || '（空のコード）'}
          </pre>
        )}
      </div>
    )
  }
  return (
    <section className="panel code-panel">
      {body(false)}
      {wide && (
        <Dialog wide title={heading} close={() => setWide(false)}>
          {body(true)}
        </Dialog>
      )}
    </section>
  )
}
