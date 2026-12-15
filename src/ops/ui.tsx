import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../Icon'
import { usePlm } from '../plm/store'
import { inspLabel, type PriceInfo } from '../plm/model'
import { Badge } from '../plm/ui'
import { GridTools, cellLabel } from './grid'

export const Progress = ({ v, w = 90 }: { v: number; w?: number }) => (
  <span className="pct prog" style={{ width: w }}><span className="pct-bar"><i style={{ width: `${Math.min(100, v)}%`, background: v >= 100 ? '#1f9d55' : undefined }} /></span><span>{v}%</span></span>
)

export function ProjectSelect({ value, onChange, all, filter }: { value: string; onChange: (v: string) => void; all?: boolean; filter?: (status: string) => boolean }) {
  const { s } = usePlm()
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {all && <option value="">전체</option>}
      {s.projects.filter((p) => !filter || filter(p.status)).map((p) => <option key={p.no} value={p.no}>{p.no} {p.name}</option>)}
    </select>
  )
}

export const Kpi = ({ label, value, sub, tone, onClick, on }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'bad' | 'good' | 'warn'; onClick?: () => void; on?: boolean }) => (
  <div className={`kpi ${tone ?? ''} ${onClick ? 'click' : ''} ${on ? 'on' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined} aria-pressed={onClick ? !!on : undefined}>
    <span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}
  </div>
)

export const Empty = ({ children }: { children: ReactNode }) => <div className="muted pad c">{children}</div>

/** 번호 칸: 클릭하면 다른 화면으로 이동 */
export function Jump({ to, param, children }: { to: string; param?: string; children: ReactNode }) {
  const { go } = usePlm()
  return <span className="link" onClick={(e) => { e.stopPropagation(); go(to, param) }}>{children}</span>
}

export const num = (v: string) => Number(v.replace(/[^0-9.-]/g, '')) || 0

/** 그리드 체크박스 선택 */
export function useChecks(keys: string[]) {
  const [sel, setSel] = useState<Set<string>>(new Set())
  const live = keys.filter((k) => sel.has(k))
  const all = keys.length > 0 && live.length === keys.length
  const toggle = (k: string) => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })
  return {
    picked: live,
    has: (k: string) => sel.has(k),
    clear: () => setSel(new Set()),
    head: <th className="ck"><input type="checkbox" aria-label="전체 선택" checked={all} onChange={() => setSel(all ? new Set() : new Set(keys))} /></th>,
    cell: (k: string) => <td className="ck" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label="선택" checked={sel.has(k)} onChange={() => toggle(k)} /></td>,
  }
}

/** 그리드 위 줄: 데이터 탭(총·선택 건수) + 버튼 묶음(엑셀 포함) */
export function GridBar({ total, picked, children, name }: { total?: number; picked?: number; children?: ReactNode; name: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [cnt, setCnt] = useState(0)
  const [max, setMax] = useState(false)
  useEffect(() => {
    const bar = ref.current, card = bar?.nextElementSibling as HTMLElement | null, pager = card?.nextElementSibling as HTMLElement | null
    const els = [bar, card, pager?.classList.contains('pager') ? pager : null].filter(Boolean) as HTMLElement[]
    els.forEach((e, i) => e.classList.toggle(['gmax-bar', 'gmax-card', 'gmax-pager'][i], max))
    document.body.classList.toggle('gmax', max)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMax(false) }
    if (max) window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [max])
  const excel = () => {
    const table = ref.current?.nextElementSibling?.querySelector('table')
    if (!table) return
    const rows = [...table.querySelectorAll('tr')].filter((tr) => (tr as HTMLElement).dataset.f !== '0').map((tr) => [...tr.querySelectorAll('th,td')].filter((c) => !c.classList.contains('ck') && (c as HTMLElement).style.display !== 'none').map((c) => `"${((c.tagName === 'TH' ? cellLabel(c as HTMLElement) : c.textContent) ?? '').replace(/"/g, '""').trim()}"`).join(','))
    const blob = new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `${name}.csv`; a.click()
  }
  return (
    <div className="grid-bar" ref={ref}>
      <div className="tabs"><span>데이터<em>총 {total ?? cnt}건{picked ? ` · 선택 ${picked}건` : ''}</em></span></div>
      <div className="btns">{children}<GridTools name={name} anchor={ref} onCount={setCnt} /><button className="btn" onClick={excel}><Icon name="download" />엑셀</button><button className={`btn ${max ? 'on-filter' : ''}`} onClick={() => setMax(!max)} title={max ? '원래 크기 (Esc)' : '그리드만 화면 가득 보기'}>{max ? '⤡ 원래 크기' : '⤢ 크게 보기'}</button></div>
    </div>
  )
}

/** 품목 마스터의 검사구분 표시 */
export function InspBadge({ p }: { p?: Pick<PriceInfo, 'insp' | 'sampleRate' | 'sampleMin'> }) {
  if (!p) return <Badge v="전수" t="blue" />
  return <span title={inspLabel(p)}><Badge v={p.insp === '샘플' ? `샘플 ${p.sampleRate}%` : p.insp} t={p.insp === '전수' ? 'blue' : p.insp === '샘플' ? 'amber' : 'gray'} /></span>
}

/** 왼쪽 목록 패널 접기·펼치기 (.split 첫 자식으로 넣음, 화면별 기억) */
export function SplitToggle({ name, label }: { name: string; label: string }) {
  const key = `fold:${name}`
  const [fold, setFold] = useState(() => { try { return localStorage.getItem(key) === '1' } catch { return false } })
  const flip = () => { const v = !fold; setFold(v); try { localStorage.setItem(key, v ? '1' : '0') } catch { /* 무시 */ } }
  return (
    <button className={`split-tog ${fold ? 'folded' : ''}`} onClick={flip} title={fold ? `${label} 펼치기` : `${label} 숨기기 (그리드 넓게 보기)`}>
      <span className="st-arrow">{fold ? '»' : '«'}</span>
      {fold && <span className="st-label">{label}</span>}
    </button>
  )
}

export type MdCol<T> = { h: string; v: (r: T) => ReactNode; r?: boolean }
/** 2안 목록·상세: 왼쪽 그리드(정렬·필터·페이지) + 행을 고르면 오른쪽 상세 패널 */
export function MdList<T>({ name, rows, rowKey, cols, cur, onPick, children, chips }: { name: string; rows: T[]; rowKey: (r: T) => string; cols: MdCol<T>[]; cur?: string; onPick: (k: string) => void; children?: ReactNode; chips?: ReactNode }) {
  return (
    <div className="md-list">
      {chips && <div className="md-chips">{chips}</div>}
      <GridBar name={name}>{children}</GridBar>
      <div className="content-card"><div className="tbl-wrap"><table className="tbl md-tbl">
        <thead><tr>{cols.map((c) => <th key={c.h} className={c.r ? 'r' : ''}>{c.h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => { const k = rowKey(r); return (
          <tr key={k} className={`click ${k === cur ? 'sel' : ''}`} onClick={() => onPick(k)}>{cols.map((c) => <td key={c.h} className={c.r ? 'r' : ''}>{c.v(r)}</td>)}</tr>) })}
          {!rows.length && <tr><td colSpan={cols.length}><Empty>조건에 맞는 데이터가 없습니다.</Empty></td></tr>}
        </tbody>
      </table></div></div>
    </div>
  )
}

/** 상태 카드 필터 (1안): 카드를 누르면 그 상태만, 다시 누르면 전체 */
export function StatusCards<K extends string>({ items, value, onChange }: { items: { k: K; label: string; n: ReactNode; tone?: 'bad' | 'good' | 'warn'; sub?: ReactNode }[]; value: K | ''; onChange: (k: K | '') => void }) {
  return <div className="stat-row compact status-cards">{items.map((x) => <Kpi key={x.k} label={x.label} value={x.n} sub={x.sub} tone={x.tone} on={value === x.k} onClick={() => onChange(value === x.k ? '' : x.k)} />)}</div>
}
