import type { ReactNode } from 'react'
import { usePlm } from '../plm/store'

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
