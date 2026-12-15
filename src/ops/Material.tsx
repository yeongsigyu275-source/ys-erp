import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../Icon'
import { QC_LEAD, QC_STAFF, TODAY, dateAdd, defaultInsp, fmt, inspQty, poAmount, unitQty } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Field, Modal, PageHead } from '../plm/ui'
import type { MoveType, WorkOrder } from './model'
import { receivedQty, useOps } from './store'
import { EtaCell, useEta } from './eta'
import { MdList, Empty, GridBar, InspBadge, Jump, Kpi, ProjectSelect, num, useChecks, SplitToggle } from './ui'

/** 입고 처리: 발주확정 발주서 기준으로 입고 수량을 등록 → 수입검사 대기 */
export function ReceiveScreen() {
  const { s, focus, go, toast } = usePlm()
  const { o, receive } = useOps()
  const [pj, setPj] = useState(focus.receive ?? '')
  const [cur, setCur] = useState<string>()
  const [qty, setQty] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  useEffect(() => { if (focus.receive) setPj(focus.receive) }, [focus.receive])
  const pos = s.orders.filter((x) => x.status === '발주확정' && (!pj || x.projectNo === pj)).map((po) => {
    const ord = po.lines.reduce((a, l) => a + l.qty, 0)
    const got = po.lines.reduce((a, l) => a + Math.min(l.qty, receivedQty(o.receipts, po.no, l.partNo)), 0)
    return { po, ord, got, rate: Math.round(got / Math.max(1, ord) * 100) }
  })
  const [rf, setRf] = useState<'' | '미입고' | '부분입고' | '입고완료' | '납기지연'>('')
  const rkind = (x: (typeof pos)[number]) => (x.rate >= 100 ? '입고완료' : x.rate > 0 ? '부분입고' : '미입고')
  const shown = pos.filter((x) => !rf || (rf === '납기지연' ? x.rate < 100 && x.po.dueDate < TODAY : rkind(x) === rf))
  const sel = pos.find((x) => x.po.no === cur) ?? shown.find((x) => x.rate < 100) ?? shown[0]
  const lines = sel ? sel.po.lines.map((l) => { const got = receivedQty(o.receipts, sel.po.no, l.partNo); return { ...l, got, left: Math.max(0, l.qty - got) } }) : []
  const [qc, setQc] = useState('')
  const pick = (no: string) => { setCur(no); setQty({}); setNote(''); setQc('') }
  const val = (partNo: string, left: number) => qty[partNo] ?? left
  // 품목 마스터 값 → 없으면 품목 유형별 기본값 (엑셀 BOM으로만 들어온 품번도 동작)
  const pinfo = (partNo: string) => s.prices.find((p) => p.partNo === partNo) ?? (() => { const l = sel?.po.lines.find((x) => x.partNo === partNo); return l ? defaultInsp(l) : undefined })()
  const thisLines = lines.filter((l) => l.left > 0 && val(l.partNo, l.left) > 0)
  const needQc = thisLines.filter((l) => (pinfo(l.partNo)?.insp ?? '전수') !== '무검사')
  // 품목 마스터의 품질담당자 중 가장 많은 사람을 기본값으로 (입고 담당자가 바꿀 수 있음)
  const autoQc = (() => { const c: Record<string, number> = {}; needQc.forEach((l) => { const q = pinfo(l.partNo)?.qc; if (q && q !== '-') c[q] = (c[q] ?? 0) + 1 }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? QC_STAFF[0] })()
  const assignee = qc || autoQc
  const submit = () => {
    if (!sel) return
    const rl = lines.map((l) => { const q = Math.min(val(l.partNo, l.left), l.left); const p = pinfo(l.partNo); return { partNo: l.partNo, name: l.name, proc: l.proc, qty: q, defect: 0, insp: p?.insp ?? '전수' as const, checkQty: inspQty(p, q) } }).filter((l) => l.qty > 0)
    if (!rl.length) { toast('입고할 수량이 없습니다.'); return }
    const no = receive(sel.po.no, rl, note, assignee)
    const free = rl.filter((l) => l.insp === '무검사').length
    toast(free === rl.length ? `${no} 무검사 품목이라 바로 재고에 입고했습니다.` : `${no} 입고 등록. ${assignee}님에게 수입검사 요청 알림을 보냈습니다.${free ? ` 무검사 ${free}품목은 바로 재고 입고.` : ''}`); setQty({}); setQc('')
  }
  return (
    <div className="screen">
      <PageHead crumb="자재·재고" title="입고 처리" desc="결재가 끝난(발주확정) 발주서의 납품을 받습니다. 입고 수량을 넣고 등록하면 수입검사 대기로 가고, 검사에 합격한 수량만 재고에 들어갑니다. 부분 입고도 됩니다." />
      <div className="search-panel"><div className="search-fields"><Field label="프로젝트"><ProjectSelect all value={pj} onChange={(v) => { setPj(v); setCur(undefined) }} /></Field></div>
        <div className="stat-row compact status-cards">
          {(['미입고', '부분입고', '입고완료'] as const).map((k) => <Kpi key={k} label={k} value={pos.filter((x) => rkind(x) === k).length} tone={k === '입고완료' ? 'good' : k === '부분입고' ? 'warn' : undefined} on={rf === k} onClick={() => setRf(rf === k ? '' : k)} />)}
          <Kpi label="납기 지연" value={pos.filter((x) => x.rate < 100 && x.po.dueDate < TODAY).length} tone="bad" on={rf === '납기지연'} onClick={() => setRf(rf === '납기지연' ? '' : '납기지연')} />
          <Kpi label="검사 대기 →" value={o.receipts.filter((r) => r.status === '검사대기').length} onClick={() => go('iqc')} />
        </div></div>
      <div className="split md2 dw">
        <SplitToggle name="receive" label="발주서 목록" />
        <MdList name="입고대상발주" rows={shown} rowKey={(x) => x.po.no} cur={sel?.po.no} onPick={pick} cols={[
          { h: '발주번호', v: (x) => <b>{x.po.no}</b> }, { h: '공급업체', v: (x) => x.po.supplier }, { h: '프로젝트', v: (x) => `${x.po.projectNo}${x.po.unitCode ? `-${x.po.unitCode}` : ''}` },
          { h: '납기', v: (x) => <span className={x.rate < 100 && x.po.dueDate < TODAY ? 'err-text' : ''}>{x.po.dueDate}</span> }, { h: '입고', r: true, v: (x) => `${x.got}/${x.ord}` },
          { h: '상태', v: (x) => <Badge v={rkind(x)} t={x.rate >= 100 ? 'green' : x.rate > 0 ? 'amber' : 'blue'} /> },
        ]} />
        {sel ? (
          <div className="content-card scroll"><div className="pad">
            <div className="row-end"><h2 className="doc-title">{sel.po.no} · {sel.po.supplier}</h2><div className="actions"><button className="btn primary" onClick={submit}><Icon name="check" />입고 등록</button></div></div>
            <div className="muted">프로젝트 {sel.po.projectNo}{sel.po.unitCode ? `-${sel.po.unitCode}` : ''} · 발주일 {sel.po.date} · 납기 {sel.po.dueDate} · 발주금액 {fmt(poAmount(sel.po))}원 {sel.po.dueDate < TODAY && sel.rate < 100 && <Badge v="납기 지연" />}</div>
            <table className="tbl mt">
              <thead><tr><th>품번</th><th>품명</th><th>재질/규격</th><th className="c">조달</th><th className="r">발주</th><th className="r">기입고</th><th className="r">잔량</th><th className="r">이번 입고</th><th className="c">검사구분</th><th className="r">검사 수량</th><th>품질담당</th></tr></thead>
              <tbody>{lines.map((l) => (
                <tr key={l.partNo} className={l.left === 0 ? 'done' : ''}>
                  <td>{l.partNo}</td><td>{l.name}</td><td>{l.material !== '-' ? l.material : l.spec}</td><td className="c"><span className={`proc p-${l.proc}`}>{l.proc}</span></td><td className="r">{l.qty}</td><td className="r">{l.got}</td><td className="r">{l.left}</td>
                  <td className="r">{l.left > 0 ? <input className="cell-in r" style={{ width: 60 }} value={val(l.partNo, l.left)} onChange={(e) => setQty({ ...qty, [l.partNo]: Math.min(l.left, num(e.target.value)) })} /> : '완료'}</td>
                  {(() => { const p = pinfo(l.partNo); const q = l.left > 0 ? Math.min(val(l.partNo, l.left), l.left) : 0; return <><td className="c"><InspBadge p={p} /></td><td className="r">{q ? (p?.insp === '무검사' ? '-' : inspQty(p, q)) : ''}</td><td>{p?.qc ?? '-'}</td></> })()}
                </tr>))}</tbody>
            </table>
            <div className="assign mt">
              <Field label="수입검사 담당자"><select value={assignee} onChange={(e) => setQc(e.target.value)} disabled={!needQc.length}>{QC_STAFF.map((x) => <option key={x}>{x}</option>)}</select></Field>
              <div className="assign-msg">{!thisLines.length ? '이번 입고 수량이 없습니다.' : !needQc.length ? <>모두 <b>무검사</b> 품목입니다. 등록하면 검사 없이 바로 재고에 들어갑니다.</> : <>
                검사 대상 <b>{needQc.length}품목</b>은 <b>{assignee}</b>님에게 검사 요청 알림이 갑니다 (기한 {dateAdd(TODAY, 2)}, 넘기면 {assignee === QC_LEAD ? '다시 알림' : `품질팀장 ${QC_LEAD}님에게 재알림`})).
                {thisLines.length > needQc.length && <> 무검사 <b>{thisLines.length - needQc.length}품목</b>은 바로 재고 입고.</>}
                {qc && qc !== autoQc && <span className="muted"> · 기본 담당 {autoQc}에서 변경함</span>}</>}</div>
            </div>
            <div className="form-grid mt"><Field label="입고 메모" wide><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 거래명세서 번호, 포장 상태" /></Field></div>
            <div className="section-title">이 발주의 입고 이력</div>
            <table className="tbl"><thead><tr><th>입고번호</th><th>입고일</th><th className="r">품목</th><th className="r">수량</th><th className="c">수입검사</th></tr></thead>
              <tbody>{o.receipts.filter((r) => r.poNo === sel.po.no).map((r) => <tr key={r.no}><td><Jump to="iqc" param={r.no}>{r.no}</Jump></td><td>{r.date}</td><td className="r">{r.lines.length}</td><td className="r">{r.lines.reduce((a, l) => a + l.qty, 0)}</td><td className="c"><Badge v={r.status} /></td></tr>)}</tbody></table>
          </div></div>
        ) : <div className="content-card"><Empty>발주서를 선택하세요.</Empty></div>}
      </div>
    </div>
  )
}

/** 열린 작업지시들의 미불출 소요량 (할당) */
const useAllocated = () => {
  const { s } = usePlm()
  const { o } = useOps()
  return useMemo(() => {
    const m: Record<string, number> = {}
    o.wos.filter((w) => w.status !== '완료').forEach((w) => {
      const p = s.projects.find((x) => x.no === w.projectNo)
      const lines = s.bom.filter((l) => l.projectNo === w.projectNo && l.unitCode === w.unitCode)
      lines.filter((l) => l.proc !== '조립').forEach((l) => { const need = unitQty(l, lines) * (p?.qty ?? 1); const left = Math.max(0, need - (w.issued[l.partNo] ?? 0)); if (left) m[l.partNo] = (m[l.partNo] ?? 0) + left })
    })
    return m
  }, [s, o.wos])
}

/** 재고 현황 */
export function StockScreen() {
  const { s, toast } = usePlm()
  const { addMove } = useOps()
  const alloc = useAllocated()
  const [q, setQ] = useState('')
  const [proc, setProc] = useState('')
  const [onlyShort, setOnlyShort] = useState(false)
  const [adj, setAdj] = useState<{ partNo: string; qty: number; reason: string } | null>(null)
  const { adjustStock } = usePlm()
  const keys = [...new Set([...Object.keys(s.stock), ...Object.keys(alloc)])]
  const rows = keys.map((k) => {
    const l = s.bom.find((x) => x.partNo === k)
    const on = s.stock[k] ?? 0
    const al = alloc[k] ?? 0
    return { partNo: k, name: l?.name ?? k, spec: l?.spec || l?.material || '', proc: l?.proc ?? '구매', projectNo: l?.proc === '가공' ? l.projectNo : '공용', on, al, avail: on - al, price: l?.price ?? 0 }
  }).filter((r) => (r.on > 0 || r.al > 0) && (!q || (r.partNo + r.name).toLowerCase().includes(q.toLowerCase())) && (!proc || r.proc === proc) && (!onlyShort || r.avail < 0))
    .sort((a, b) => a.avail - b.avail || a.partNo.localeCompare(b.partNo))
  const value = rows.reduce((a, r) => a + r.on * r.price, 0)
  const chk = useChecks(rows.map((r) => r.partNo))
  return (
    <div className="screen">
      <PageHead crumb="자재·재고" title="재고 현황" desc="현재고(입고 − 불출 ± 조정)와 진행 중 작업지시의 미불출 소요량(할당)을 비교합니다. 가용이 마이너스면 불출 전에 입고되어야 할 수량입니다." />
      <div className="search-panel">
        <div className="search-fields">
          <Field label="품번/품명"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색어" /></Field>
          <Field label="조달"><select value={proc} onChange={(e) => setProc(e.target.value)}><option value="">전체</option><option>가공</option><option>구매</option><option>소재</option></select></Field>
          <label className="chk self-end"><input type="checkbox" checked={onlyShort} onChange={(e) => setOnlyShort(e.target.checked)} />가용 부족만</label>
        </div>
        <div className="stat-row compact"><Kpi label="품목" value={rows.length} /><Kpi label="재고 금액" value={`${fmt(Math.round(value / 1000))}천원`} /><Kpi label="가용 부족" value={rows.filter((r) => r.avail < 0).length} tone="bad" /></div>
      </div>
      <GridBar name="재고현황" total={rows.length} picked={chk.picked.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>품번</th><th>품명</th><th>규격/재질</th><th className="c">조달</th><th>구분</th><th className="r">현재고</th><th className="r">할당(미불출)</th><th className="r">가용</th><th className="r">단가</th><th className="r">재고금액</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.partNo} className={chk.has(r.partNo) ? 'checked' : ''}>
              {chk.cell(r.partNo)}<td>{r.partNo}</td><td>{r.name}</td><td>{r.spec}</td><td className="c"><span className={`proc p-${r.proc}`}>{r.proc}</span></td><td>{r.projectNo === '공용' ? '공용 재고' : `프로젝트 ${r.projectNo}`}</td>
              <td className="r">{r.on}</td><td className="r">{r.al || ''}</td><td className={`r ${r.avail < 0 ? 'bad' : ''}`}>{r.avail}</td><td className="r">{fmt(r.price)}</td><td className="r">{fmt(r.on * r.price)}</td>
              <td><button className="btn sm" onClick={() => setAdj({ partNo: r.partNo, qty: 0, reason: '실사 차이' })}>조정</button></td>
            </tr>))}</tbody>
          <tfoot><tr><td /><td colSpan={5} className="c">합계</td><td className="r">{rows.reduce((a, r) => a + r.on, 0)}</td><td className="r">{rows.reduce((a, r) => a + r.al, 0)}</td><td /><td /><td className="r">{fmt(value)}</td><td /></tr></tfoot>
        </table>
        {!rows.length && <Empty>조건에 맞는 재고가 없습니다.</Empty>}
      </div></div>
      {adj && (
        <Modal title={`재고 조정 · ${adj.partNo}`} onClose={() => setAdj(null)} foot={<><button className="btn" onClick={() => setAdj(null)}>취소</button><button className="btn primary" disabled={!adj.qty} onClick={() => { adjustStock({ [adj.partNo]: adj.qty }); addMove({ date: TODAY, type: '조정', partNo: adj.partNo, name: s.bom.find((l) => l.partNo === adj.partNo)?.name ?? adj.partNo, qty: adj.qty, ref: adj.reason }); toast('재고를 조정했습니다.'); setAdj(null) }}>조정 저장</button></>}>
          <div className="form-grid">
            <Field label="현재고"><input readOnly value={s.stock[adj.partNo] ?? 0} /></Field>
            <Field label="조정 수량 (+/−)"><input type="number" value={adj.qty} onChange={(e) => setAdj({ ...adj, qty: Number(e.target.value) })} /></Field>
            <Field label="사유" wide><select value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })}>{['실사 차이', '파손·폐기', '타 프로젝트 전용', '기타'].map((x) => <option key={x}>{x}</option>)}</select></Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** 자재 불출: 작업지시의 피킹 리스트 → 불출 → 재고 차감 */
export function IssueScreen() {
  const { s, focus, go, toast } = usePlm()
  const { o, issue } = useOps()
  const openWos = o.wos.filter((w) => w.status !== '완료')
  const [cur, setCur] = useState(focus.issue ?? openWos[0]?.no)
  const [qty, setQty] = useState<Record<string, number>>({})
  useEffect(() => { if (focus.issue) { setCur(focus.issue); setQty({}) } }, [focus.issue])
  const wo = o.wos.find((w) => w.no === cur)
  const lines = wo ? pickList(wo, s) : []
  const val = (partNo: string, def: number) => qty[partNo] ?? def
  const short = lines.filter((l) => l.remain > l.stock)
  const etaOf = useEta()
  const submit = () => {
    if (!wo) return
    const q: Record<string, number> = {}
    lines.forEach((l) => { const v = Math.min(val(l.partNo, l.def), l.stock, l.remain); if (v > 0) q[l.partNo] = v })
    if (!Object.keys(q).length) { toast('불출할 수량이 없습니다. 재고를 확인하세요.'); return }
    issue(wo.no, q); setQty({})
    toast(`${wo.no}에 ${Object.keys(q).length}개 품목을 불출했습니다. 재고에서 차감됩니다.`)
  }
  return (
    <div className="screen">
      <PageHead crumb="자재·재고" title="자재 불출" desc="작업지시(Unit)별 BOM 소요량 대비 불출 현황입니다. 재고가 있는 만큼 불출되고, 부족한 품목은 입고·발주로 바로 이동할 수 있습니다." />
      <div className="split">
        <SplitToggle name="issue" label="작업지시 목록" />
        <div className="list-panel">
          {openWos.map((w) => {
            const pl = pickList(w, s)
            const need = pl.reduce((a, l) => a + l.need, 0)
            const iss = pl.reduce((a, l) => a + l.issued, 0)
            return (
              <div key={w.no} className={`list-item ${w.no === cur ? 'on' : ''}`} onClick={() => { setCur(w.no); setQty({}) }}>
                <div className="li-top"><b>{w.no}</b><Badge v={w.status} /></div>
                <div className="li-title">{w.unitName}</div>
                <div className="muted small">{w.team} · 착수 {w.start} · 불출 {Math.round(iss / Math.max(1, need) * 100)}%</div>
              </div>
            )
          })}
          {!openWos.length && <Empty>진행 중인 작업지시가 없습니다.</Empty>}
        </div>
        {wo ? (
          <div className="content-card scroll"><div className="pad">
            <div className="row-end"><h2 className="doc-title">{wo.no} · {wo.unitName}</h2><div className="actions">
              {short.length > 0 && <button className="btn" onClick={() => go('pocreate')}>부족분 발주</button>}
              <button className="btn primary" onClick={submit}><Icon name="check" />불출 처리</button></div></div>
            {short.length > 0 && <div className="banner warn">재고 부족 {short.length}개 품목: 입고 처리 또는 발주가 필요합니다. <span className="link" onClick={() => go('receive', wo.projectNo)}>입고 처리로 이동</span></div>}
            <table className="tbl mt">
              <thead><tr><th>품번</th><th>품명</th><th className="c">조달</th><th className="r">소요</th><th className="r">기불출</th><th className="r">잔량</th><th className="r">현재고</th><th className="r">이번 불출</th><th className="c">상태</th><th className="c">입고 예정일</th></tr></thead>
              <tbody>{lines.map((l) => (
                <tr key={l.partNo} className={l.remain === 0 ? 'done' : ''}>
                  <td>{l.partNo}</td><td>{l.name}</td><td className="c"><span className={`proc p-${l.proc}`}>{l.proc}</span></td><td className="r">{l.need}</td><td className="r">{l.issued}</td><td className="r">{l.remain}</td><td className={`r ${l.remain > l.stock ? 'bad' : ''}`}>{l.stock}</td>
                  <td className="r">{l.remain > 0 && l.stock > 0 ? <input className="cell-in r" style={{ width: 56 }} value={val(l.partNo, l.def)} onChange={(e) => setQty({ ...qty, [l.partNo]: num(e.target.value) })} /> : ''}</td>
                  <td className="c">{l.remain === 0 ? <Badge v="불출완료" /> : l.stock >= l.remain ? <Badge v="불출가능" t="blue" /> : l.stock > 0 ? <Badge v="일부 부족" t="amber" /> : <Badge v="재고 부족" />}</td>
                  <td className="c nowrap">{l.remain > l.stock ? <EtaCell i={etaOf(wo.projectNo, wo.unitCode, l.partNo)} /> : ''}</td>
                </tr>))}</tbody>
            </table>
          </div></div>
        ) : <div className="content-card"><Empty>작업지시를 선택하세요.</Empty></div>}
      </div>
    </div>
  )
}

export function pickList(wo: WorkOrder, s: ReturnType<typeof usePlm>['s']) {
  const p = s.projects.find((x) => x.no === wo.projectNo)
  const lines = s.bom.filter((l) => l.projectNo === wo.projectNo && l.unitCode === wo.unitCode)
  const seen = new Map<string, { partNo: string; name: string; proc: string; need: number }>()
  lines.filter((l) => l.proc !== '조립').forEach((l) => {
    const need = unitQty(l, lines) * (p?.qty ?? 1)
    const e = seen.get(l.partNo)
    if (e) e.need += need; else seen.set(l.partNo, { partNo: l.partNo, name: l.name, proc: l.proc, need })
  })
  return [...seen.values()].map((l) => {
    const issued = wo.issued[l.partNo] ?? 0
    const remain = Math.max(0, l.need - issued)
    const stock = s.stock[l.partNo] ?? 0
    return { ...l, issued, remain, stock, def: Math.min(remain, stock) }
  })
}

/** 재고 수불부 */
export function LedgerScreen() {
  const { o } = useOps()
  const [type, setType] = useState<MoveType | ''>('')
  const [pj, setPj] = useState('')
  const [q, setQ] = useState('')
  const rows = o.moves.filter((m) => (!type || m.type === type) && (!pj || m.projectNo === pj) && (!q || (m.partNo + m.name + m.ref).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="screen">
      <PageHead crumb="자재·재고" title="재고 수불부" desc="입고(수입검사 합격분)·불출·조정이 모두 기록됩니다. 참조번호를 누르면 원 전표로 이동합니다." />
      <div className="search-panel"><div className="search-fields">
        <Field label="구분"><select value={type} onChange={(e) => setType(e.target.value as MoveType | '')}><option value="">전체</option><option>입고</option><option>불출</option><option>조정</option><option>반품</option></select></Field>
        <Field label="프로젝트"><ProjectSelect all value={pj} onChange={setPj} /></Field>
        <Field label="품번/참조"><input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
      </div><div className="stat-row compact"><Kpi label="입고" value={rows.filter((m) => m.type === '입고').reduce((a, m) => a + m.qty, 0)} /><Kpi label="불출" value={-rows.filter((m) => m.type === '불출').reduce((a, m) => a + m.qty, 0)} /></div></div>
      <GridBar name="재고수불부" total={rows.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>일자</th><th className="c">구분</th><th>품번</th><th>품명</th><th className="r">수량</th><th>프로젝트</th><th>참조</th></tr></thead>
          <tbody>{rows.map((m, i) => (
            <tr key={i}><td>{m.date}</td><td className="c"><Badge v={m.type} t={m.type === '입고' ? 'green' : m.type === '불출' ? 'blue' : 'amber'} /></td><td>{m.partNo}</td><td>{m.name}</td><td className={`r ${m.qty < 0 ? 'bad' : ''}`}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td><td>{m.projectNo ?? ''}</td>
              <td>{m.ref.startsWith('GR-') ? <Jump to="iqc" param={m.ref}>{m.ref}</Jump> : m.ref.startsWith('WO-') ? <Jump to="issue" param={m.ref}>{m.ref}</Jump> : m.ref}</td></tr>))}</tbody>
          <tfoot><tr><td colSpan={4} className="c">증감 합계</td><td className="r">{rows.reduce((a, m) => a + m.qty, 0)}</td><td colSpan={2} className="r">{rows.length}건</td></tr></tfoot>
        </table>
      </div></div>
    </div>
  )
}
