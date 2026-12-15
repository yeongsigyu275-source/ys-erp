import { useMemo, useState } from 'react'
import { unitQty, type BomLine } from '../plm/model'
import { EtaCell, useEta } from './eta'
import { orderedQty, usePlm } from '../plm/store'
import { Badge, DrawIcons, Field, Modal, PageHead } from '../plm/ui'
import { useOps } from './store'
import { GridBar, Kpi, Progress } from './ui'

/**
 * 프로젝트별 발주·입고 대시보드
 * 품목 = 프로젝트 BOM의 조립품을 뺀 부품 줄(Unit별). 소요 = BOM 수량 × 수주 대수
 * 발주 품목 = 발주 수량(작성중·결재중·발주확정)이 소요를 채운 품목, 입고 품목 = 합격 입고 수량이 소요를 채운 품목
 */
export function PoDashScreen() {
  const { s, go } = usePlm()
  const { o } = useOps()
  const [st, setSt] = useState('')
  const [view, setView] = useState<{ pj: string; kind: Kind } | null>(null)
  const open = (pj: string, kind: Kind) => (e: React.MouseEvent) => { e.stopPropagation(); setView({ pj, kind }) }
  const cell = (pj: string, kind: Kind, n: number) => (n ? <span className="link num-link" title={`${KIND_LABEL[kind]} 목록 보기`} onClick={open(pj, kind)}>{n}</span> : <span className="muted">0</span>)
  const rows = useMemo(() => s.projects.map((p) => {
    const lines = s.bom.filter((l) => l.projectNo === p.no)
    const parts = lines.filter((l) => l.proc !== '조립')
    let ordered = 0, partial = 0, received = 0, recvPartial = 0, waiting = 0
    const items: Item[] = []
    parts.forEach((l) => {
      const need = unitQty(l, lines.filter((x) => x.unitCode === l.unitCode)) * p.qty
      const ord = orderedQty(s.orders, p.no, l.unitCode, l.partNo)
      if (ord >= need) ordered++; else if (ord > 0) partial++
      const rcv = o.receipts.filter((r) => r.projectNo === p.no && (!r.unitCode || r.unitCode === l.unitCode))
      const got = rcv.reduce((a, r) => a + r.lines.filter((x) => x.partNo === l.partNo).reduce((b, x) => b + x.qty - x.defect, 0), 0)
      const pend = rcv.filter((r) => r.status === '검사대기').some((r) => r.lines.some((x) => x.partNo === l.partNo))
      if (pend) waiting++
      if (got >= need && need > 0) received++; else if (got > 0) recvPartial++
      const pos = s.orders.filter((x) => x.projectNo === p.no && x.status !== '취소' && x.status !== '반려' && x.lines.some((y) => y.unitCode === l.unitCode && y.partNo === l.partNo))
      items.push({ l, need, ord, got, pend, pos: pos.map((x) => x.no), poStatus: pos.map((x) => x.status) })
    })
    const total = parts.length
    return { p, items, total, ordered, notOrdered: total - ordered, partial, received, notReceived: total - received, recvPartial, waiting, units: s.units.filter((u) => u.projectNo === p.no).length }
  }), [s, o.receipts])
  const shown = rows.filter((r) => !st || r.p.status === st)
  const pct = (a: number, b: number) => (b ? Math.round(a / b * 100) : 0)
  const sum = (k: 'total' | 'ordered' | 'notOrdered' | 'received' | 'notReceived' | 'waiting') => shown.reduce((a, r) => a + r[k], 0)
  return (
    <div className="screen">
      <PageHead crumb="구매" title="프로젝트별 발주·입고 현황" desc="프로젝트마다 BOM 부품(조립품 제외) 몇 개가 발주됐고 입고됐는지 한 표로 봅니다. 소요 수량(BOM 수량 × 수주 대수)을 모두 채운 품목만 발주·입고 품목으로 셉니다. 숫자를 누르면 해당 품목 목록이 열립니다." />
      <div className="search-panel"><div className="search-fields">
        <Field label="프로젝트 상태"><select value={st} onChange={(e) => setSt(e.target.value)}><option value="">전체</option>{[...new Set(s.projects.map((p) => p.status))].map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div><div className="stat-row compact">
        <Kpi label="총 품목" value={sum('total')} />
        <Kpi label="미발주 품목" value={sum('notOrdered')} tone={sum('notOrdered') ? 'warn' : 'good'} />
        <Kpi label="미입고 품목" value={sum('notReceived')} tone={sum('notReceived') ? 'warn' : 'good'} />
        <Kpi label="수입검사 대기" value={sum('waiting')} onClick={() => go('iqc')} />
      </div></div>
      <GridBar name="프로젝트별_발주입고현황" total={shown.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl nono po-dash">
          <thead>
            <tr><th rowSpan={2} className="c">No</th><th colSpan={4} className="c grp">프로젝트 기본정보</th><th rowSpan={2} className="r">총 품목수</th><th colSpan={3} className="c grp">발주 상태</th><th colSpan={4} className="c grp">자재 입고 상태</th></tr>
            <tr><th>프로젝트 번호</th><th>프로젝트명</th><th>고객사</th><th className="c">진행</th><th className="r">발주 품목</th><th className="r">미발주 품목</th><th style={{ width: 150 }}>발주율</th><th className="r">입고 품목</th><th className="r">미입고 품목</th><th className="r">검사 대기</th><th style={{ width: 150 }}>입고율</th></tr>
          </thead>
          <tbody>{shown.map((r, i) => (
            <tr key={r.p.no}>
              <td className="c">{i + 1}</td>
              <td><span className="link" onClick={() => go('postatus')}><b>{r.p.no}</b></span></td><td>{r.p.name}</td><td>{r.p.customer}</td><td className="c"><Badge v={r.p.status} /></td>
              <td className="r"><b>{r.total ? cell(r.p.no, 'all', r.total) : '-'}</b>{r.total > 0 && <div className="muted small">Unit {r.units}</div>}</td>
              <td className="r">{cell(r.p.no, 'ordered', r.ordered)}</td>
              <td className={`r ${r.notOrdered ? 'warn-cell' : ''}`}>{cell(r.p.no, 'notOrdered', r.notOrdered)}{r.partial > 0 && <div className="muted small">부분 {r.partial}</div>}</td>
              <td>{r.total ? <Progress v={pct(r.ordered, r.total)} w={140} /> : <span className="muted small">BOM 없음</span>}</td>
              <td className="r">{cell(r.p.no, 'received', r.received)}</td>
              <td className={`r ${r.notReceived ? 'warn-cell' : ''}`}>{cell(r.p.no, 'notReceived', r.notReceived)}{r.recvPartial > 0 && <div className="muted small">부분 {r.recvPartial}</div>}</td>
              <td className="r">{r.waiting ? cell(r.p.no, 'waiting', r.waiting) : ''}</td>
              <td>{r.total ? <Progress v={pct(r.received, r.total)} w={140} /> : ''}</td>
            </tr>))}</tbody>
          <tfoot><tr><td /><td colSpan={4} className="c">합계</td><td className="r">{sum('total')}</td><td className="r">{sum('ordered')}</td><td className="r">{sum('notOrdered')}</td><td><Progress v={pct(sum('ordered'), sum('total'))} w={140} /></td><td className="r">{sum('received')}</td><td className="r">{sum('notReceived')}</td><td className="r">{sum('waiting') || ''}</td><td><Progress v={pct(sum('received'), sum('total'))} w={140} /></td></tr></tfoot>
        </table>
      </div></div>
      {view && <ItemList row={rows.find((r) => r.p.no === view.pj)!} kind={view.kind} onKind={(k) => setView({ ...view, kind: k })} onClose={() => setView(null)} />}
      <div className="hint mt">발주 품목은 작성중·결재중·발주확정 발주서를 모두 셉니다(취소·반려 제외). 입고 품목은 수입검사 불량을 뺀 수량 기준이며, 검사 대기 중인 입고분도 포함합니다.</div>
    </div>
  )
}

type Item = { l: BomLine; need: number; ord: number; got: number; pend: boolean; pos: string[]; poStatus: string[] }
type Kind = 'all' | 'ordered' | 'notOrdered' | 'received' | 'notReceived' | 'waiting'
const KIND_LABEL: Record<Kind, string> = { all: '전체', ordered: '발주완료', notOrdered: '미발주', received: '입고완료', notReceived: '미입고', waiting: '검사 대기' }
const match = (i: Item, k: Kind) => k === 'all' || (k === 'ordered' ? i.ord >= i.need : k === 'notOrdered' ? i.ord < i.need : k === 'received' ? i.got >= i.need && i.need > 0 : k === 'notReceived' ? !(i.got >= i.need && i.need > 0) : i.pend)

/** 숫자를 누르면 열리는 품목 목록 */
function ItemList({ row, kind, onKind, onClose }: { row: { p: { no: string; name: string; customer: string }; items: Item[] }; kind: Kind; onKind: (k: Kind) => void; onClose: () => void }) {
  const { go } = usePlm()
  const etaOf = useEta()
  const list = row.items.filter((i) => match(i, kind))
  const state = (i: Item) => i.got >= i.need && i.need > 0 ? '입고완료' : i.pend ? '검사대기' : i.got > 0 ? '부분입고' : i.ord >= i.need ? '발주완료' : i.ord > 0 ? '부분발주' : '미발주'
  const foot = <>
    {kind === 'notOrdered' && <button className="btn primary" onClick={() => { onClose(); go('pocreate', row.p.no) }}>미발주 {list.length}품목 자동 발주 생성 →</button>}
    {kind === 'notReceived' && <button className="btn primary" onClick={() => { onClose(); go('receive', row.p.no) }}>입고 처리로</button>}
    {kind === 'waiting' && <button className="btn primary" onClick={() => { onClose(); go('iqc') }}>수입검사로</button>}
    <button className="btn" onClick={onClose}>닫기</button></>
  return (
    <Modal wide mode="조회" title={`${row.p.no} ${row.p.name} · ${KIND_LABEL[kind]} 품목 ${list.length}건`} onClose={onClose} foot={foot}>
      <div className="row-end"><span className="muted">{row.p.customer}</span>
        <div className="seg">{(Object.keys(KIND_LABEL) as Kind[]).map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => onKind(k)}>{KIND_LABEL[k]} {row.items.filter((i) => match(i, k)).length}</button>)}</div></div>
      <div className="tbl-wrap mt dash-items" style={{ maxHeight: '58vh' }}>
        <table className="tbl">
          <thead><tr><th>Unit</th><th>품번</th><th>도면</th><th>품명</th><th>규격/재질</th><th className="c">조달</th><th>공급업체</th><th className="r">소요</th><th className="r">발주</th><th className="r">입고</th><th>발주서</th><th className="c">입고 예정일</th><th className="c">상태</th></tr></thead>
          <tbody>{list.map((i) => (
            <tr key={i.l.id}>
              <td>{i.l.unitCode}</td><td>{i.l.partNo}</td><td>{i.l.proc === '가공' && <DrawIcons partNo={i.l.partNo} />}</td><td>{i.l.name}</td><td>{i.l.spec || i.l.material}</td>
              <td className="c"><span className={`proc p-${i.l.proc}`}>{i.l.proc}</span></td><td>{i.l.supplier || <Badge v="업체 미정" t="gray" />}</td>
              <td className="r">{i.need}</td><td className={`r ${i.ord < i.need ? 'bad' : ''}`}>{i.ord}</td><td className={`r ${i.got < i.need ? 'bad' : ''}`}>{i.got}</td>
              <td>{i.pos.map((no) => <span key={no} className="link" onClick={() => { onClose(); go('polist', no) }}>{no} </span>)}</td>
              <td className="c nowrap">{i.got >= i.need && i.need > 0 ? <span className="muted">입고 완료</span> : <EtaCell i={etaOf(i.l.projectNo, i.l.unitCode, i.l.partNo)} />}</td>
              <td className="c"><Badge v={state(i)} /></td>
            </tr>))}
            {!list.length && <tr><td colSpan={13} className="empty">해당 품목이 없습니다.</td></tr>}</tbody>
        </table>
      </div>
    </Modal>
  )
}
