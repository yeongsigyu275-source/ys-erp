import { useState } from 'react'
import type { Row, Screen } from './types'
import { Icon } from './Icon'

export default function NewRecordModal({ screen, count, onClose, onSave }: { screen: Screen; count: number; onClose: () => void; onSave: (r: Row) => void }) {
  const autoKey = screen.keyPrefix ? `${screen.keyPrefix}${String(count + 1).padStart(4, '0')}` : ''
  const [form, setForm] = useState<Row>(() => {
    const r: Row = {}
    screen.cols.forEach((c) => {
      if (c.type === 'date') r[c.field] = '2026-11-28'
      else if (c.options) r[c.field] = c.options[0]
      else if (c.type === 'number' || c.type === 'money' || c.type === 'percent') r[c.field] = 0
      else r[c.field] = ''
    })
    r[screen.keyField] = autoKey
    return r
  })
  const set = (f: string, v: string | number) => setForm((x) => ({ ...x, [f]: v }))

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{screen.title} · 신규 등록</h2>
          <button className="icon-btn" onClick={onClose} aria-label="닫기"><Icon name="x" /></button>
        </div>
        <form className="modal-body" onSubmit={(e) => { e.preventDefault(); onSave(form) }}>
          {screen.cols.map((c) => (
            <label key={c.field} className="mf">
              <span>{c.header}{c.field === screen.keyField && autoKey && <em> (자동채번)</em>}</span>
              {c.options ? (
                <select value={String(form[c.field])} onChange={(e) => set(c.field, e.target.value)}>{c.options.map((o) => <option key={o}>{o}</option>)}</select>
              ) : c.type === 'date' ? (
                <input type="date" value={String(form[c.field])} onChange={(e) => set(c.field, e.target.value)} />
              ) : c.type === 'number' || c.type === 'money' || c.type === 'percent' ? (
                <input type="number" value={Number(form[c.field])} onChange={(e) => set(c.field, Number(e.target.value))} />
              ) : (
                <input value={String(form[c.field])} readOnly={c.field === screen.keyField && !!autoKey} onChange={(e) => set(c.field, e.target.value)} />
              )}
            </label>
          ))}
          <div className="modal-foot">
            <button type="button" className="btn" onClick={onClose}>취소</button>
            <button type="submit" className="btn primary">저장</button>
          </div>
        </form>
      </div>
    </div>
  )
}
