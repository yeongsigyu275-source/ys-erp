import { useState } from 'react'
import { Icon } from '../Icon'
import { usePlm } from './store'
import { Badge } from './ui'

export interface Sel { projectNo: string; unitCode?: string }

/** 좌측 트리: 1단계 프로젝트 → 2단계 Unit */
export default function ProjectTree({ sel, onSel, unitOnly }: { sel: Sel; onSel: (s: Sel) => void; unitOnly?: boolean }) {
  const { s } = usePlm()
  const [open, setOpen] = useState<Record<string, boolean>>({ [sel.projectNo]: true })
  const [q, setQ] = useState('')
  return (
    <div className="ptree">
      <div className="menu-search"><Icon name="search" /><input placeholder="프로젝트·Unit 검색" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="ptree-body">
        {s.projects.filter((p) => !q || (p.no + p.name).includes(q) || s.units.some((u) => u.projectNo === p.no && u.name.includes(q))).map((p) => {
          const isOpen = open[p.no] || !!q
          const units = s.units.filter((u) => u.projectNo === p.no)
          return (
            <div key={p.no}>
              <div className={`pt-node l1 ${sel.projectNo === p.no && !sel.unitCode ? 'on' : ''}`} onClick={() => { setOpen((o) => ({ ...o, [p.no]: !isOpen || !unitOnly })); if (!unitOnly) onSel({ projectNo: p.no }) }}>
                <span className={`chev ${isOpen ? 'open' : ''}`} onClick={(e) => { e.stopPropagation(); setOpen((o) => ({ ...o, [p.no]: !isOpen })) }}><Icon name="chev" size={13} /></span>
                <span className="lvl">1</span>
                <span className="pt-label"><b>{p.no}</b> {p.name}</span>
              </div>
              {isOpen && units.map((u) => (
                <div key={u.code} className={`pt-node l2 ${sel.projectNo === p.no && sel.unitCode === u.code ? 'on' : ''}`} onClick={() => onSel({ projectNo: p.no, unitCode: u.code })}>
                  <span className="lvl">2</span>
                  <span className="pt-label">{u.code} {u.name}</span>
                  <span className="pt-meta">V{u.version}</span>
                  <Badge v={u.state} />
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
