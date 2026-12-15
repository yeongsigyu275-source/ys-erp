import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../Icon'

/**
 * 그리드 도구 (글로벌 ERP 표준 방식)
 * - 열 머리 클릭 정렬: 한 번 오름차순, 두 번 내림차순, 세 번 해제. Shift+클릭으로 여러 열 정렬
 * - 열 필터: 머리의 깔때기 → 값 체크박스(문자) / 범위(숫자·날짜)
 * - 열 숨기기, 페이지 번호·페이지당 건수
 * - 보기 저장: 위 설정 조합을 이름 붙여 저장하고 다시 불러옴 (SAP Variant 방식)
 * 데모는 화면에 그려진 행을 브라우저에서 다루고, 백엔드 연결 후에는 같은 설정값을 서버 조회 조건으로 넘깁니다.
 */

export type Filter = { kind: 'set'; values: string[] } | { kind: 'range'; min?: string; max?: string; type: 'num' | 'date' }
type Sort = { idx: number; dir: 1 | -1 }
export type GridState = { hidden: number[]; sort: Sort[]; filters: Record<number, Filter>; size: number }
type View = { name: string; state: GridState }
type Col = { idx: number; label: string; leaf: HTMLTableCellElement | null; sortable: boolean }

const SIZES = [10, 20, 50, 100]
const EMPTY: GridState = { hidden: [], sort: [], filters: {}, size: 20 }
const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* 저장소 사용 불가 */ } },
}

/* ---------- 표 읽기 ---------- */

/** 머리글 행들 → 열 번호별 이름과 맨 아래 칸 (rowSpan·colSpan 반영) */
function headerColumns(table: HTMLTableElement): Col[] {
  const rows = [...(table.tHead?.rows ?? [])]
  const grid: (HTMLTableCellElement | null)[][] = rows.map(() => [])
  rows.forEach((tr, r) => {
    let c = 0
    ;[...tr.cells].forEach((cell) => {
      while (grid[r][c]) c++
      const span = Number(cell.dataset.cs ?? cell.colSpan)
      for (let dr = 0; dr < cell.rowSpan; dr++) for (let dc = 0; dc < span; dc++) { if (grid[r + dr]) grid[r + dr][c + dc] = cell }
      c += span
    })
  })
  const n = Math.max(0, ...grid.map((g) => g.length))
  const out: Col[] = []
  for (let c = 0; c < n; c++) {
    if (grid.some((g) => g[c]?.classList.contains('ck'))) continue
    const parts: string[] = []
    grid.forEach((g) => { const cell = g[c]; if (cell) { const t = cellLabel(cell); if (t && parts[parts.length - 1] !== t) parts.push(t) } })
    if (!parts.length) continue
    const leaf = grid[grid.length - 1]?.[c] ?? null
    out.push({ idx: c, label: parts.join(' > '), leaf, sortable: !!leaf && Number(leaf.dataset.cs ?? leaf.colSpan) === 1 })
  }
  return out
}
export const cellLabel = (cell: HTMLElement) => (cell.dataset.label ?? [...cell.childNodes].filter((n) => !(n instanceof HTMLElement && n.classList.contains('gh'))).map((n) => n.textContent).join('')).trim()

/** 본문 행 하나 → 열 번호별 값 */
function rowValues(tr: HTMLTableRowElement): Record<number, string> {
  const out: Record<number, string> = {}
  let c = 0
  ;[...tr.cells].forEach((cell) => {
    const f = cell.querySelector('input:not([type=checkbox]),select') as HTMLInputElement | null
    out[c] = (cell.dataset.v ?? (f ? f.value : cell.textContent) ?? '').trim()
    c += Number(cell.dataset.cs ?? cell.colSpan)
  })
  return out
}
const isEmptyRow = (r: HTMLTableRowElement) => r.cells.length === 1 && r.cells[0].colSpan > 1
const NUM = /^[-+]?[\d,]+(\.\d+)?\s*(%|원|건|개|EA|ea|h|시간|일|명|대|M|백만|천원)?$/
const toNum = (v: string) => Number(v.replace(/[^\d.+-]/g, ''))
const DATE = /^\d{4}-\d{2}-\d{2}/
export function colType(values: string[]): 'num' | 'date' | 'text' {
  const vs = values.filter(Boolean)
  if (!vs.length) return 'text'
  if (vs.every((v) => DATE.test(v))) return 'date'
  if (vs.every((v) => NUM.test(v))) return 'num'
  return 'text'
}
function compare(a: string, b: string) {
  if (!a && !b) return 0
  if (!a) return 1
  if (!b) return -1
  if (NUM.test(a) && NUM.test(b)) return toNum(a) - toNum(b)
  return a.localeCompare(b, 'ko', { numeric: true })
}
export function passes(v: string, f: Filter) {
  if (f.kind === 'set') return f.values.includes(v)
  if (f.type === 'date') { const d = v.slice(0, 10); return !!d && (!f.min || d >= f.min) && (!f.max || d <= f.max) }
  if (!v) return false
  const n = toNum(v)
  return (f.min === undefined || f.min === '' || n >= Number(f.min)) && (f.max === undefined || f.max === '' || n <= Number(f.max))
}

/** 열 숨기기: 각 행의 칸 숨기기 / colSpan 줄이기 */
function hideColumns(table: HTMLTableElement, hidden: Set<number>) {
  const occupied: Record<number, Set<number>> = {}
  ;[...table.rows].forEach((tr, r) => {
    let c = 0
    ;[...tr.cells].forEach((cell) => {
      while (occupied[r]?.has(c)) c++
      if (cell.dataset.cs === undefined && cell.colSpan > 1) cell.dataset.cs = String(cell.colSpan)
      const span = Number(cell.dataset.cs ?? cell.colSpan)
      for (let dr = 1; dr < cell.rowSpan; dr++) { (occupied[r + dr] ??= new Set()); for (let dc = 0; dc < span; dc++) occupied[r + dr].add(c + dc) }
      let shown = 0
      for (let dc = 0; dc < span; dc++) if (!hidden.has(c + dc)) shown++
      cell.style.display = shown ? '' : 'none'
      if (span > 1) cell.colSpan = Math.max(1, shown)
      c += span
    })
  })
}

const FUNNEL = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>'

/* ---------- 도구 ---------- */

/** 그리드 막대(anchor) 바로 다음 요소 안의 첫 표에 정렬·필터·열 숨기기·페이지를 붙입니다 */
export function GridTools({ name, anchor, onCount }: { name: string; anchor: RefObject<HTMLElement | null>; onCount?: (n: number) => void }) {
  const [st, setSt] = useState<GridState>(() => {
    const cur = store.get<string>(`view-cur:${name}`, '')
    const v = cur && store.get<View[]>(`views:${name}`, []).find((x) => x.name === cur)
    return v ? v.state : { ...EMPTY, hidden: store.get<number[]>(`cols:${name}`, []), size: store.get<number>(`page:${name}`, 20) }
  })
  const [view, setView] = useState(() => store.get<string>(`view-cur:${name}`, ''))
  const [page, setPage] = useState(1)
  const [count, setCount] = useState({ all: 0, shown: 0 })
  const [pop, setPop] = useState<null | { kind: 'cols' | 'views' | 'filter'; x: number; y: number; idx?: number }>(null)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const stRef = useRef(st); stRef.current = st
  const pageRef = useRef(page); pageRef.current = page
  const onCountRef = useRef(onCount); onCountRef.current = onCount

  const table = useCallback(() => (anchor.current?.nextElementSibling?.querySelector('table') ?? null) as HTMLTableElement | null, [anchor])

  const update = (patch: Partial<GridState>, keepView = false) => {
    const next = { ...stRef.current, ...patch }
    setSt(next)
    if (patch.hidden) store.set(`cols:${name}`, patch.hidden)
    if (patch.size) store.set(`page:${name}`, patch.size)
    if (!keepView && view) { setView(''); store.set(`view-cur:${name}`, '') }
    if (patch.filters || patch.size) setPage(1)
  }

  // 페이지 영역: 표를 감싼 카드 바로 뒤
  useEffect(() => {
    const card = anchor.current?.nextElementSibling as HTMLElement | null
    if (!card) return
    const el = document.createElement('div')
    el.className = 'pager'
    card.after(el)
    setHost(el)
    return () => el.remove()
  }, [anchor])

  // 표에 상태 적용 (행·머리 변경 시 다시 적용)
  useEffect(() => {
    const t = table()
    if (!t) return
    let order = 0
    let reordered = false
    const run = () => {
      ob.disconnect()
      const s = stRef.current
      const cols = headerColumns(t)
      // 머리: 정렬 표시와 필터 단추
      cols.forEach((c) => {
        const th = c.leaf
        if (!th || !c.sortable) return
        let gh = th.querySelector(':scope > .gh') as HTMLElement | null
        if (!gh) { gh = document.createElement('span'); gh.className = 'gh'; th.appendChild(gh); th.classList.add('sortable') }
        th.dataset.col = String(c.idx)
        const si = s.sort.findIndex((x) => x.idx === c.idx)
        const ind = si < 0 ? '' : `<i class="gh-sort">${s.sort[si].dir === 1 ? '▲' : '▼'}${s.sort.length > 1 ? `<sub>${si + 1}</sub>` : ''}</i>`
        const html = `${ind}<b class="gh-f${s.filters[c.idx] ? ' on' : ''}" title="열 필터">${FUNNEL}</b>`
        if (gh.innerHTML !== html) gh.innerHTML = html
      })
      // 본문: 필터 → 정렬 → 페이지
      const body = t.tBodies[0]
      if (body) {
        const rows = [...body.rows].filter((r) => !isEmptyRow(r))
        if (!s.sort.length && !reordered) rows.forEach((r, i) => { r.dataset.oi = String(i) })
        else rows.forEach((r) => { if (!r.dataset.oi) r.dataset.oi = String(order++ + 100000) })
        const vals = new Map(rows.map((r) => [r, rowValues(r)]))
        const fs = Object.entries(s.filters)
        const keep = rows.filter((r) => fs.every(([i, f]) => passes(vals.get(r)![Number(i)] ?? '', f)))
        const sorted = [...rows].sort((a, b) => {
          for (const k of s.sort) { const d = compare(vals.get(a)![k.idx] ?? '', vals.get(b)![k.idx] ?? ''); if (d) return d * k.dir }
          return Number(a.dataset.oi) - Number(b.dataset.oi)
        })
        if (sorted.some((r, i) => rows[i] !== r)) sorted.forEach((r) => body.appendChild(r))
        reordered = s.sort.length > 0
        const pages = Math.max(1, Math.ceil(keep.length / s.size))
        const p = Math.min(pageRef.current, pages)
        const from = (p - 1) * s.size
        const show = new Set(sorted.filter((r) => keep.includes(r)).slice(from, from + s.size))
        rows.forEach((r) => { r.style.display = show.has(r) ? '' : 'none'; r.dataset.f = keep.includes(r) ? '1' : '0' })
        body.style.counterReset = `rowno ${from}`
        setCount({ all: rows.length, shown: keep.length })
        onCountRef.current?.(rows.length)
        if (p !== pageRef.current) setPage(p)
      }
      hideColumns(t, new Set(s.hidden))
      ob.takeRecords()
      ob.observe(t, { childList: true, subtree: true, characterData: true })
    }
    const ob = new MutationObserver(run)
    run()
    return () => ob.disconnect()
  }, [table, st, page])

  // 머리 클릭: 정렬 / 깔때기: 필터
  useEffect(() => {
    const t = table()
    const head = t?.tHead
    if (!head) return
    const onClick = (e: MouseEvent) => {
      const th = (e.target as HTMLElement).closest('th[data-col]') as HTMLTableCellElement | null
      if (!th || (e.target as HTMLElement).closest('input,button,select,a')) return
      const idx = Number(th.dataset.col)
      if ((e.target as HTMLElement).closest('.gh-f')) {
        const r = th.getBoundingClientRect()
        setPop({ kind: 'filter', idx, x: Math.min(r.left, window.innerWidth - 290), y: r.bottom + 2 })
        return
      }
      const cur = stRef.current.sort
      const has = cur.find((x) => x.idx === idx)
      const nextOne: Sort | null = !has ? { idx, dir: 1 } : has.dir === 1 ? { idx, dir: -1 } : null
      const others = e.shiftKey ? cur.filter((x) => x.idx !== idx) : []
      const sort = nextOne ? (e.shiftKey && has ? cur.map((x) => (x.idx === idx ? nextOne : x)) : [...others, nextOne]) : others
      update({ sort })
    }
    head.addEventListener('click', onClick)
    return () => head.removeEventListener('click', onClick)
  })

  const open = (kind: 'cols' | 'views', el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    setPop(pop?.kind === kind ? null : { kind, x: Math.max(8, r.right - 280), y: r.bottom + 4 })
  }
  const cols = (() => { const t = table(); return t ? headerColumns(t) : [] })()
  const nFilter = Object.keys(st.filters).length
  const views = store.get<View[]>(`views:${name}`, [])

  const pages = Math.max(1, Math.ceil(count.shown / st.size))
  const start = Math.max(1, Math.min(page - 4, pages - 9))
  const nums = Array.from({ length: Math.min(10, pages) }, (_, i) => start + i)
  const from = count.shown ? (page - 1) * st.size + 1 : 0

  return (
    <>
      {(nFilter > 0 || st.sort.length > 0) && (
        <span className="gt-chips">
          {nFilter > 0 && <span className="gt-chip">필터 {nFilter}<button onClick={() => update({ filters: {} })} title="필터 모두 해제">×</button></span>}
          {st.sort.length > 0 && <span className="gt-chip">정렬 {st.sort.map((x) => `${cols.find((c) => c.idx === x.idx)?.label ?? ''}${x.dir === 1 ? '▲' : '▼'}`).join(', ')}<button onClick={() => update({ sort: [] })} title="정렬 해제">×</button></span>}
        </span>
      )}
      <button className={`btn ${view ? 'on-filter' : ''}`} onClick={(e) => open('views', e.currentTarget)} title="저장한 보기"><Icon name="views" />보기: {view || '기본'} ▾</button>
      <button className={`btn ${st.hidden.length ? 'on-filter' : ''}`} onClick={(e) => open('cols', e.currentTarget)} title="표시할 열 고르기"><Icon name="cols" />열 숨기기{st.hidden.length > 0 && <em className="cnt">{st.hidden.length}</em>}</button>

      {pop && createPortal(<>
        <div className="colpick-back" onClick={() => setPop(null)} />
        {pop.kind === 'cols' && (
          <div className="colpick" style={{ left: pop.x, top: pop.y }}>
            <div className="cp-head"><b>표시할 열</b><span className="muted small">{cols.length - cols.filter((c) => st.hidden.includes(c.idx)).length}/{cols.length}</span></div>
            <label className="cp-all"><input type="checkbox" checked={!cols.some((c) => st.hidden.includes(c.idx))} onChange={(e) => update({ hidden: e.target.checked ? [] : cols.slice(1).map((c) => c.idx) })} />전체 선택</label>
            <div className="cp-list">{cols.map((c) => (
              <label key={c.idx}><input type="checkbox" checked={!st.hidden.includes(c.idx)} onChange={() => {
                const h = st.hidden.includes(c.idx) ? st.hidden.filter((x) => x !== c.idx) : [...st.hidden, c.idx]
                if (cols.every((x) => h.includes(x.idx))) return
                update({ hidden: h })
              }} />{c.label}</label>
            ))}</div>
            <div className="cp-foot"><button className="btn sm" onClick={() => update({ hidden: [] })}><Icon name="reset" size={13} />기본값 복원</button><span className="muted small">이 화면 설정으로 기억</span></div>
          </div>
        )}
        {pop.kind === 'views' && (
          <ViewMenu x={pop.x} y={pop.y} views={views} current={view}
            onPick={(v) => { setSt(v.state); setView(v.name); setPage(1); store.set(`view-cur:${name}`, v.name); store.set(`cols:${name}`, v.state.hidden); setPop(null) }}
            onDefault={() => { setSt({ ...EMPTY }); setView(''); setPage(1); store.set(`view-cur:${name}`, ''); store.set(`cols:${name}`, []); setPop(null) }}
            onSave={(n) => { const next = [...views.filter((v) => v.name !== n), { name: n, state: st }]; store.set(`views:${name}`, next); setView(n); store.set(`view-cur:${name}`, n); setPop(null) }}
            onDelete={(n) => { store.set(`views:${name}`, views.filter((v) => v.name !== n)); if (view === n) { setView(''); store.set(`view-cur:${name}`, '') } setPop({ ...pop }) }}
          />
        )}
        {pop.kind === 'filter' && pop.idx !== undefined && (
          <FilterPop key={pop.idx} x={pop.x} y={pop.y} label={cols.find((c) => c.idx === pop.idx)?.label ?? ''}
            values={(() => { const t = table(); return t ? [...(t.tBodies[0]?.rows ?? [])].filter((r) => !isEmptyRow(r)).map((r) => rowValues(r)[pop.idx!] ?? '') : [] })()}
            filter={st.filters[pop.idx]} sortDir={st.sort.find((x) => x.idx === pop.idx)?.dir}
            onSort={(dir) => { update({ sort: [{ idx: pop.idx!, dir }] }); setPop(null) }}
            onApply={(f) => { const fs = { ...st.filters }; if (f) fs[pop.idx!] = f; else delete fs[pop.idx!]; update({ filters: fs }); setPop(null) }}
          />
        )}
      </>, document.body)}

      {host && createPortal(<>
        <span className="pg-info">{from}-{Math.min(page * st.size, count.shown)} / 총 {count.shown}건{count.shown !== count.all && <em className="pg-filtered"> (필터 적용 · 전체 {count.all}건)</em>}</span>
        <div className="pg-nav">
          <button disabled={page <= 1} onClick={() => setPage(1)} title="처음">«</button>
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} title="이전">‹</button>
          {nums.map((n) => <button key={n} className={n === page ? 'on' : ''} onClick={() => setPage(n)}>{n}</button>)}
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} title="다음">›</button>
          <button disabled={page >= pages} onClick={() => setPage(pages)} title="끝">»</button>
        </div>
        <label className="pg-size">페이지당
          <select value={st.size} onChange={(e) => update({ size: Number(e.target.value) })}>
            {SIZES.map((s) => <option key={s} value={s}>{s}건</option>)}
          </select>
        </label>
      </>, host)}
    </>
  )
}

function ViewMenu({ x, y, views, current, onPick, onDefault, onSave, onDelete }: { x: number; y: number; views: View[]; current: string; onPick: (v: View) => void; onDefault: () => void; onSave: (n: string) => void; onDelete: (n: string) => void }) {
  const [nm, setNm] = useState(current)
  return (
    <div className="colpick views-pop" style={{ left: x, top: y }}>
      <div className="cp-head"><b>내 보기</b><span className="muted small">필터·정렬·숨긴 열·페이지당 건수</span></div>
      <div className="cp-list">
        <button className={`vw ${!current ? 'on' : ''}`} onClick={onDefault}>기본 (설정 없음)</button>
        {views.map((v) => (
          <div key={v.name} className={`vw-row ${current === v.name ? 'on' : ''}`}>
            <button className="vw" onClick={() => onPick(v)}>{v.name}<span className="muted small">{describe(v.state)}</span></button>
            <button className="vw-del" onClick={() => onDelete(v.name)} title="삭제">×</button>
          </div>
        ))}
        {!views.length && <div className="muted small pad-s">저장한 보기가 없습니다. 지금 설정에 이름을 붙여 저장해 보세요.</div>}
      </div>
      <div className="cp-foot">
        <input className="vw-name" placeholder="보기 이름 (예: 1251 미입고)" value={nm} onChange={(e) => setNm(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && nm.trim()) onSave(nm.trim()) }} />
        <button className="btn sm primary" disabled={!nm.trim()} onClick={() => onSave(nm.trim())}><Icon name="save" size={13} />현재 설정 저장</button>
      </div>
    </div>
  )
}
const describe = (s: GridState) => [Object.keys(s.filters).length && `필터 ${Object.keys(s.filters).length}`, s.sort.length && `정렬 ${s.sort.length}`, s.hidden.length && `숨김 ${s.hidden.length}`, `${s.size}건`].filter(Boolean).join(' · ')

function FilterPop({ x, y, label, values, filter, sortDir, onSort, onApply }: { x: number; y: number; label: string; values: string[]; filter?: Filter; sortDir?: 1 | -1; onSort: (d: 1 | -1) => void; onApply: (f: Filter | null) => void }) {
  const type = colType(values)
  const counts = new Map<string, number>()
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1))
  const uniq = [...counts.keys()].sort((a, b) => compare(a, b))
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Set<string>>(() => new Set(filter?.kind === 'set' ? filter.values : uniq))
  const [min, setMin] = useState(filter?.kind === 'range' ? filter.min ?? '' : '')
  const [max, setMax] = useState(filter?.kind === 'range' ? filter.max ?? '' : '')
  const [mode, setMode] = useState<'range' | 'set'>(filter?.kind === 'set' || type === 'text' ? 'set' : 'range')
  const shown = uniq.filter((v) => !q || v.toLowerCase().includes(q.toLowerCase()))
  const apply = () => {
    if (mode === 'range' && type !== 'text') onApply(min || max ? { kind: 'range', type, min, max } : null)
    else onApply(sel.size === uniq.length ? null : { kind: 'set', values: [...sel] })
  }
  return (
    <div className="colpick filter-pop" style={{ left: x, top: y }} onKeyDown={(e) => { if (e.key === 'Enter') apply() }}>
      <div className="cp-head"><b>{label}</b><span className="muted small">{type === 'num' ? '숫자' : type === 'date' ? '날짜' : '문자'}</span></div>
      <div className="fp-sort">
        <button className={`btn sm ${sortDir === 1 ? 'on-filter' : ''}`} onClick={() => onSort(1)}>▲ 오름차순</button>
        <button className={`btn sm ${sortDir === -1 ? 'on-filter' : ''}`} onClick={() => onSort(-1)}>▼ 내림차순</button>
      </div>
      {type !== 'text' && (
        <div className="fp-mode">
          <label><input type="radio" checked={mode === 'range'} onChange={() => setMode('range')} />범위</label>
          <label><input type="radio" checked={mode === 'set'} onChange={() => setMode('set')} />값 선택</label>
        </div>
      )}
      {mode === 'range' && type !== 'text' ? (
        <div className="fp-range">
          <input type={type === 'date' ? 'date' : 'number'} value={min} onChange={(e) => setMin(e.target.value)} placeholder="최소" />
          <span>~</span>
          <input type={type === 'date' ? 'date' : 'number'} value={max} onChange={(e) => setMax(e.target.value)} placeholder="최대" />
        </div>
      ) : (
        <>
          <div className="fp-search"><input placeholder="값 검색" value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></div>
          <label className="cp-all"><input type="checkbox" checked={shown.every((v) => sel.has(v))} onChange={(e) => { const s = new Set(sel); shown.forEach((v) => (e.target.checked ? s.add(v) : s.delete(v))); setSel(s) }} />(전체 선택)</label>
          <div className="cp-list">{shown.map((v) => (
            <label key={v}><input type="checkbox" checked={sel.has(v)} onChange={() => { const s = new Set(sel); if (s.has(v)) s.delete(v); else s.add(v); setSel(s) }} /><span className="fp-v">{v || '(빈 값)'}</span><span className="muted small">{counts.get(v)}</span></label>
          ))}</div>
        </>
      )}
      <div className="cp-foot">
        <button className="btn sm" onClick={() => onApply(null)}>필터 해제</button>
        <button className="btn sm primary" disabled={mode === 'set' && !sel.size} onClick={apply}>적용</button>
      </div>
    </div>
  )
}
