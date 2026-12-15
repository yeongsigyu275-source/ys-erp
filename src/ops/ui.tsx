import { useRef, useState, type ReactNode } from 'react'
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

export const Kpi = ({ label, value, sub, tone, onClick }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'bad' | 'good' | 'warn'; onClick?: () => void }) => (
  <div className={`kpi ${tone ?? ''} ${onClick ? 'click' : ''}`} onClick={onClick}>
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
      <div className="btns">{children}<GridTools name={name} anchor={ref} onCount={setCnt} /><button className="btn" onClick={excel}><Icon name="download" />엑셀</button></div>
    </div>
  )
}

/** 품목 마스터의 검사구분 표시 */
export function InspBadge({ p }: { p?: Pick<PriceInfo, 'insp' | 'sampleRate' | 'sampleMin'> }) {
  if (!p) return <Badge v="전수" t="blue" />
  return <span title={inspLabel(p)}><Badge v={p.insp === '샘플' ? `샘플 ${p.sampleRate}%` : p.insp} t={p.insp === '전수' ? 'blue' : p.insp === '샘플' ? 'amber' : 'gray'} /></span>
}
