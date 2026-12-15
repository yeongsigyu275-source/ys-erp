import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../Icon'

/**
 * 그리드 열 숨기기: 버튼을 누르면 열 목록(체크박스)이 나오고, 끈 열은 표에서 숨깁니다.
 * - 화면(이름)별로 설정을 기억합니다 (브라우저 저장소, 백엔드 연결 후에는 사용자 설정으로 저장)
 * - 머리글이 2줄인 표도 "그룹 > 열" 이름으로 나옵니다
 */
type Col = { idx: number; label: string }
const mem: Record<string, number[]> = {}
const load = (k: string): number[] | null => { try { const v = localStorage.getItem(`cols:${k}`); if (v) return JSON.parse(v) } catch { /* 저장소 사용 불가 */ } return mem[k] ?? null }
const save = (k: string, v: number[]) => { mem[k] = v; try { localStorage.setItem(`cols:${k}`, JSON.stringify(v)) } catch { /* 무시 */ } }

/** 머리글 행들 → 열 번호별 이름 (rowSpan·colSpan 반영) */
function headerColumns(table: HTMLTableElement): Col[] {
  const rows = [...(table.tHead?.rows ?? [])]
  const grid: (HTMLTableCellElement | null)[][] = rows.map(() => [])
  rows.forEach((tr, r) => {
    let c = 0
    ;[...tr.cells].forEach((cell) => {
      while (grid[r][c]) c++
      for (let dr = 0; dr < cell.rowSpan; dr++) for (let dc = 0; dc < cell.colSpan; dc++) { if (grid[r + dr]) grid[r + dr][c + dc] = cell }
      c += cell.colSpan
    })
  })
  const n = Math.max(0, ...grid.map((g) => g.length))
  const out: Col[] = []
  for (let c = 0; c < n; c++) {
    const parts: string[] = []
    grid.forEach((g) => { const cell = g[c]; if (cell && !cell.classList.contains('ck')) { const t = (cell.dataset.label ?? cell.textContent ?? '').trim(); if (t && parts[parts.length - 1] !== t) parts.push(t) } })
    if (grid.some((g) => g[c]?.classList.contains('ck'))) continue
    if (!parts.length) continue
    out.push({ idx: c, label: parts.join(' > ') })
  }
  return out
}

/** 숨길 열 번호 → 각 행의 칸 숨기기 / colSpan 줄이기 */
function apply(table: HTMLTableElement, hidden: Set<number>) {
  const rows = [...table.rows]
  const occupied: Record<number, Set<number>> = {}
  rows.forEach((tr, r) => {
    let c = 0
    ;[...tr.cells].forEach((cell) => {
      while (occupied[r]?.has(c)) c++
      const span = Number(cell.dataset.cs ?? cell.colSpan)
      if (cell.dataset.cs === undefined && span > 1) cell.dataset.cs = String(span)
      for (let dr = 1; dr < cell.rowSpan; dr++) { (occupied[r + dr] ??= new Set()); for (let dc = 0; dc < span; dc++) occupied[r + dr].add(c + dc) }
      let shown = 0
      for (let dc = 0; dc < span; dc++) if (!hidden.has(c + dc)) shown++
      cell.style.display = shown ? '' : 'none'
      if (span > 1) cell.colSpan = Math.max(1, shown)
      c += span
    })
  })
}

export function ColumnPicker({ name }: { name: string }) {
  const btn = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [cols, setCols] = useState<Col[]>([])
  const [hidden, setHidden] = useState<Set<number>>(() => new Set(load(name) ?? []))
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const table = useCallback(() => {
    const b = btn.current
    if (!b) return null
    const scope = b.closest('.grid-bar')?.nextElementSibling ?? b.closest('.content-card')
    return scope?.querySelector('table') as HTMLTableElement | null
  }, [])
  useEffect(() => {
    const t = table()
    if (!t) return
    apply(t, hidden)
    const ob = new MutationObserver(() => { ob.disconnect(); apply(t, hidden); ob.observe(t, { childList: true, subtree: true }) })
    ob.observe(t, { childList: true, subtree: true })
    return () => ob.disconnect()
  }, [hidden, table])
  const set = (h: Set<number>) => { setHidden(h); save(name, [...h]) }
  const toggleOpen = () => {
    const t = table()
    if (t) setCols(headerColumns(t))
    const r = btn.current!.getBoundingClientRect()
    setPos({ x: Math.max(8, r.right - 260), y: r.bottom + 4 })
    setOpen(!open)
  }
  const n = cols.filter((c) => hidden.has(c.idx)).length || hidden.size
  return (
    <>
      <button ref={btn} className={`btn ${hidden.size ? 'on-filter' : ''}`} onClick={toggleOpen} title="표시할 열 고르기"><Icon name="cols" />열 숨기기{hidden.size > 0 && <em className="cnt">{n}</em>}</button>
      {open && createPortal(<>
        <div className="colpick-back" onClick={() => setOpen(false)} />
        <div className="colpick" style={{ left: pos.x, top: pos.y }}>
          <div className="cp-head"><b>표시할 열</b><span className="muted small">{cols.length - cols.filter((c) => hidden.has(c.idx)).length}/{cols.length}</span></div>
          <label className="cp-all"><input type="checkbox" checked={!cols.some((c) => hidden.has(c.idx))} onChange={(e) => set(e.target.checked ? new Set() : new Set(cols.slice(1).map((c) => c.idx)))} />전체 선택</label>
          <div className="cp-list">{cols.map((c) => (
            <label key={c.idx}><input type="checkbox" checked={!hidden.has(c.idx)} onChange={() => { const h = new Set(hidden); if (h.has(c.idx)) h.delete(c.idx); else h.add(c.idx); if (cols.every((x) => h.has(x.idx))) return; set(h) }} />{c.label}</label>
          ))}</div>
          <div className="cp-foot"><button className="btn sm" onClick={() => set(new Set())}><Icon name="reset" size={13} />기본값 복원</button><span className="muted small">이 화면 설정으로 기억</span></div>
        </div>
      </>, document.body)}
    </>
  )
}
