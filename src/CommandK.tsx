import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from './Icon'
import { MODULES } from './menu'
import { usePlm } from './plm/store'
import { useOps } from './ops/store'

type Hit = { kind: string; title: string; sub: string; to: string; param?: string }

/** Ctrl+K 통합 검색: 메뉴 + 프로젝트·견적·수주·발주·작업지시·부적합·결재·품목을 한 번에 찾고 바로 이동 */
export function CommandK() {
  const { s, go } = usePlm()
  const { o } = useOps()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const inp = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((v) => !v) }
      else if (e.key === 'Escape') setOpen(false)
    }
    const ev = () => setOpen(true)
    window.addEventListener('keydown', key)
    window.addEventListener('open-cmdk', ev)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('open-cmdk', ev) }
  }, [])
  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => inp.current?.focus(), 0) } }, [open])

  const all = useMemo<Hit[]>(() => [
    ...MODULES.flatMap((m) => m.screens.map((sc) => ({ kind: '메뉴', title: sc.title, sub: m.title, to: sc.id }))),
    ...s.projects.map((p) => ({ kind: '프로젝트', title: `${p.no} ${p.name}`, sub: `${p.customer} · ${p.status} · 납기 ${p.due}`, to: 'schedule', param: p.no })),
    ...o.quotes.map((x) => ({ kind: '견적', title: `${x.no} ${x.title}`, sub: `${x.customer} · ${x.status}`, to: 'quote', param: x.no })),
    ...o.orders.map((x) => ({ kind: '수주', title: `${x.no} ${x.title}`, sub: `${x.customer} · 프로젝트 ${x.projectNo}`, to: 'salesorder', param: x.no })),
    ...s.orders.map((x) => ({ kind: '발주', title: `${x.no} ${x.supplier}`, sub: `프로젝트 ${x.projectNo} · ${x.status} · 납기 ${x.dueDate}`, to: 'polist', param: x.no })),
    ...o.wos.map((x) => ({ kind: '작업지시', title: `${x.no} ${x.unitName}`, sub: `${x.team} · ${x.status} · ${x.start}~${x.due}`, to: 'worklog', param: x.no })),
    ...o.receipts.map((x) => ({ kind: '입고', title: `${x.no} ${x.supplier}`, sub: `발주 ${x.poNo} · ${x.status}`, to: 'receive', param: x.projectNo })),
    ...o.ncrs.map((x) => ({ kind: '부적합', title: `${x.no} ${x.name}`, sub: `${x.source} · ${x.status}`, to: 'ncr', param: x.no })),
    ...s.ecos.map((x) => ({ kind: 'ECO', title: `${x.no} ${x.title}`, sub: `${x.unitCode} · ${x.status}`, to: 'eco', param: x.no })),
    ...s.approvals.map((x) => ({ kind: '결재', title: `${x.no} ${x.title}`, sub: `${x.kind} · ${x.status}`, to: 'approval', param: x.no })),
    ...s.prices.map((x) => ({ kind: '품목', title: `${x.partNo} ${x.name ?? ''}`, sub: `${x.supplier} · 역전개 보기`, to: 'whereused', param: x.partNo })),
  ], [s, o])
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const hits = words.length ? all.filter((h) => { const t = `${h.kind} ${h.title} ${h.sub}`.toLowerCase(); return words.every((w) => t.includes(w)) }).slice(0, 40) : all.filter((h) => h.kind === '메뉴' && ['schedule', 'quote', 'bom', 'pocreate', 'receive', 'wo', 'approval'].includes(h.to))
  const pick = (h?: Hit) => { if (!h) return; setOpen(false); go(h.to, h.param) }
  if (!open) return null
  return (
    <div className="cmdk-back" onClick={() => setOpen(false)}>
      <div className="cmdk" role="dialog" aria-label="통합 검색" onClick={(e) => e.stopPropagation()}>
        <div className="cmdk-in"><Icon name="search" size={16} />
          <input ref={inp} value={q} placeholder="메뉴, 프로젝트·견적·발주·작업지시 번호, 품목, 업체명으로 검색" onChange={(e) => { setQ(e.target.value); setI(0) }}
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI((v) => Math.min(hits.length - 1, v + 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((v) => Math.max(0, v - 1)) } else if (e.key === 'Enter') pick(hits[i]) }} />
          <kbd>Esc</kbd></div>
        <div className="cmdk-list">
          {!words.length && <div className="cmdk-cap">자주 쓰는 메뉴</div>}
          {hits.map((h, k) => (
            <button key={h.kind + h.title + k} className={k === i ? 'on' : ''} onMouseEnter={() => setI(k)} onClick={() => pick(h)}>
              <span className="ck-kind">{h.kind}</span><b>{h.title}</b><span className="ck-sub">{h.sub}</span>
            </button>
          ))}
          {!hits.length && <div className="cmdk-cap">"{q}" 검색 결과가 없습니다.</div>}
        </div>
        <div className="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 이동</span><span><kbd>Enter</kbd> 열기</span><span><kbd>Ctrl</kbd>+<kbd>K</kbd> 언제든 열기</span></div>
      </div>
    </div>
  )
}
