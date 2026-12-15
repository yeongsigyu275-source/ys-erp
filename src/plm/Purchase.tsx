import { GridBar, Kpi } from '../ops/ui'
import { useOps } from '../ops/store'
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../Icon'
import { ETA_REASONS, ME, SUPPLIERS, TODAY, dateAdd, dateDiff, fmt, lineEta, poAmount, toPoLine, unitKey, unitQty, type BomLine, type Proc, type PurchaseOrder } from './model'
import { ApprovalBadge, LINES, LinePicker } from './BomEditor'
import { orderedQty, usePlm } from './store'
import { useEta } from '../ops/eta'
import { Badge, DrawIcons, Field, GuideBanner, Modal, PageHead } from './ui'

const SUP_NAMES = SUPPLIERS.map((x) => x.name)

/** 구매 BOM (MBOM): 배포된 EBOM에 공급업체·단가·사급/자급을 채움 */
export function PurchaseBom() {
  const { s, patchLines, toast } = usePlm()
  const [pj, setPj] = useState('1248')
  const [unit, setUnit] = useState('')
  const [onlyEmpty, setOnlyEmpty] = useState(false)
  const [patch, setPatch] = useState<Record<string, Partial<BomLine>>>({})
  const units = s.units.filter((u) => u.projectNo === pj && (!unit || u.code === unit))
  const released = units.filter((u) => u.state === '배포' || u.state === '개정중')
  const [procF, setProcF] = useState<Proc | ''>('')
  const base = s.bom.filter((l) => l.projectNo === pj && released.some((u) => u.code === l.unitCode) && l.proc !== '조립')
    .map((l) => ({ ...l, ...patch[l.id] }))
  const rows = base.filter((l) => (!onlyEmpty || !l.supplier || !l.price) && (!procF || l.proc === procF))
  const set = (id: string, p: Partial<BomLine>) => setPatch((x) => ({ ...x, [id]: { ...x[id], ...p } }))
  const fillFromMaster = () => {
    const p: Record<string, Partial<BomLine>> = { ...patch }; let n = 0
    rows.forEach((l) => { if (!l.supplier || !l.price) { const m = s.prices.find((x) => x.partNo === l.partNo) ?? s.prices.find((x) => x.partNo.split('-').slice(1).join('-') === l.spec && l.spec); if (m && m.supplier && m.price) { p[l.id] = { ...p[l.id], supplier: m.supplier, price: m.price }; n++ } } })
    setPatch(p); toast(n ? `단가 마스터에서 ${n}건을 채웠습니다.` : '단가 마스터에 일치하는 품목이 없습니다. 직접 입력하세요.')
  }
  const empty = rows.filter((l) => !l.supplier || !l.price).length
  return (
    <div className="screen">
      <PageHead crumb="구매" title="구매 BOM" desc="설계가 배포한 BOM(EBOM)에 공급업체·단가·사급/자급을 채운 구매용 BOM(MBOM)입니다. 업체·단가가 비어 있으면 발주 생성에서 '업체 미정'으로 막힙니다.">
        <button className="btn" onClick={fillFromMaster}><Icon name="wand" />단가 마스터로 채우기</button>
        <button className="btn primary" disabled={!Object.keys(patch).length} onClick={() => { patchLines(patch); setPatch({}); toast('구매 BOM을 저장했습니다.') }}><Icon name="save" />저장</button>
      </PageHead>
      <div className="search-panel">
        <div className="search-fields">
          <Field label="프로젝트"><select value={pj} onChange={(e) => { setPj(e.target.value); setUnit('') }}>{s.projects.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name}</option>)}</select></Field>
          <Field label="Unit"><select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="">전체</option>{s.units.filter((u) => u.projectNo === pj).map((u) => <option key={u.code} value={u.code}>{u.code} {u.name} ({u.state})</option>)}</select></Field>
          <label className="chk self-end"><input type="checkbox" checked={onlyEmpty} onChange={(e) => setOnlyEmpty(e.target.checked)} />업체·단가 빈 줄만</label>
        </div>
        <div className="stat-row compact status-cards">
          <Kpi label="전체 품목" value={base.length} on={!onlyEmpty && !procF} onClick={() => { setOnlyEmpty(false); setProcF('') }} />
          {(['가공', '구매', '소재'] as const).map((k) => <Kpi key={k} label={k} value={base.filter((l) => l.proc === k).length} on={procF === k} onClick={() => setProcF(procF === k ? '' : k)} />)}
          <Kpi label="업체·단가 미정" value={base.filter((l) => !l.supplier || !l.price).length} tone={empty ? 'bad' : 'good'} on={onlyEmpty} onClick={() => setOnlyEmpty(!onlyEmpty)} />
        </div>
      </div>
      {units.length > released.length && <GuideBanner id="mbom-unreleased">배포 전 Unit {units.length - released.length}개({units.filter((u) => !released.includes(u)).map((u) => u.name).join(', ')})는 구매 BOM에 나오지 않습니다. 설계에서 배포하면 자동으로 들어옵니다.</GuideBanner>}
      <GridBar name="구매 BOM" />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Unit</th><th>품번</th><th>도면</th><th>품명</th><th>규격</th><th>재질</th><th className="c">조달</th><th className="r">Unit당</th><th>공급업체</th><th className="r">단가</th><th className="c">사급/자급</th><th>설변</th></tr></thead>
          <tbody>{rows.map((l) => (
            <tr key={l.id} className={`${l.eco ? 'eco' : ''} ${patch[l.id] ? 'dirty' : ''}`}>
              <td>{l.unitCode}</td><td>{l.partNo}</td><td>{l.proc === '가공' && <DrawIcons partNo={l.partNo} />}</td><td>{l.name}</td><td>{l.spec}</td><td>{l.material}</td><td className="c"><span className={`proc p-${l.proc}`}>{l.proc}</span></td>
              <td className="r">{unitQty(l, s.bom.filter((x) => x.projectNo === l.projectNo && x.unitCode === l.unitCode))}</td>
              <td className={!l.supplier ? 'bad' : ''}><select className="cell-in" value={l.supplier} onChange={(e) => set(l.id, { supplier: e.target.value })}><option value="">업체 미정</option>{SUP_NAMES.map((n) => <option key={n}>{n}</option>)}</select></td>
              <td className={`r ${!l.price ? 'bad' : ''}`}><input className="cell-in r" style={{ width: 90 }} value={l.price ? fmt(l.price) : ''} onChange={(e) => set(l.id, { price: Number(e.target.value.replace(/[^0-9]/g, '')) })} /></td>
              <td className="c"><select className="cell-in" value={l.supplyType} onChange={(e) => set(l.id, { supplyType: e.target.value as BomLine['supplyType'] })}><option>자급</option><option>사급</option></select></td>
              <td>{l.eco && <Badge v={`설변 ${l.eco}`} t="amber" />}</td>
            </tr>))}</tbody>
        </table>
      </div></div>
    </div>
  )
}

interface Target { l: BomLine; need: number; ordered: number; stockUse: number; orderQty: number; amount: number; lead: number; appr: string; limitLeft?: number; cut: number }

/** ★ 발주 생성: 범위(프로젝트/Unit) + 조건 → 업체별 발주서 일괄 생성 → 품의 상신 */
export function PoCreate() {
  const { s, focus, createPOs, go, toast } = usePlm()
  const [basis, setBasis] = useState<'프로젝트' | 'Unit'>('Unit')
  const [pj, setPj] = useState('1248')
  const [unit, setUnit] = useState('02')
  const [procs, setProcs] = useState<Proc[]>(['가공', '구매', '소재'])
  const [sup, setSup] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'supplier' | 'partNo' | 'amount' | 'lead'>('supplier')
  const [onlyRemain, setOnlyRemain] = useState(true)
  useEffect(() => { if (focus.pocreate) { setPj(focus.pocreate); setBasis('프로젝트'); setOnlyRemain(true) } }, [focus.pocreate])
  const [useStock, setUseStock] = useState(true)
  const [due, setDue] = useState(dateAdd(TODAY, 14))
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [created, setCreated] = useState<string[]>([])
  const [showSubmit, setShowSubmit] = useState(false)
  const project = s.projects.find((p) => p.no === pj)!
  const scopeUnits = s.units.filter((u) => u.projectNo === pj && (basis === '프로젝트' || u.code === unit))
  const okUnits = scopeUnits.filter((u) => u.state === '배포')
  const blocked = scopeUnits.filter((u) => u.state !== '배포')

  const targets = useMemo(() => {
    const alloc: Record<string, number> = {}
    const out: Target[] = []
    // 한도승인: 전 프로젝트 누적 발주량(취소 제외)이 한도를 넘지 않게
    const allOrdered: Record<string, number> = {}
    s.orders.filter((o) => o.status !== '취소' && o.status !== '반려').forEach((o) => o.lines.forEach((l) => { allOrdered[l.partNo] = (allOrdered[l.partNo] ?? 0) + l.qty }))
    okUnits.forEach((u) => {
      const lines = s.bom.filter((l) => l.projectNo === pj && l.unitCode === u.code)
      lines.filter((l) => l.proc !== '조립').forEach((l) => {
        const need = unitQty(l, lines) * project.qty
        const ordered = orderedQty(s.orders, pj, u.code, l.partNo)
        const left = Math.max(0, need - ordered)
        const avail = Math.max(0, (s.stock[l.partNo] ?? 0) - (alloc[l.partNo] ?? 0))
        const stockUse = useStock && l.proc !== '가공' ? Math.min(avail, left) : 0
        alloc[l.partNo] = (alloc[l.partNo] ?? 0) + stockUse
        const item = s.prices.find((p) => p.partNo === l.partNo)
        const appr = item?.approval ?? '승인'
        let orderQty = left - stockUse
        let limitLeft: number | undefined
        let cut = 0
        if (appr === '한도승인') {
          limitLeft = Math.max(0, item!.limitQty - (allOrdered[l.partNo] ?? 0))
          const q = Math.min(orderQty, limitLeft)
          cut = orderQty - q; orderQty = q
          allOrdered[l.partNo] = (allOrdered[l.partNo] ?? 0) + q
        }
        out.push({ l, need, ordered, stockUse, orderQty, amount: orderQty * l.price, lead: item?.leadDays ?? 0, appr, limitLeft, cut })
      })
    })
    return out
  }, [okUnits, s, pj, project.qty, useStock])

  const shown = targets.filter((t) => procs.includes(t.l.proc) && (!sup || (sup === '__none' ? !t.l.supplier : t.l.supplier === sup)) && (!onlyRemain || t.orderQty > 0) && (!q || (t.l.partNo + t.l.name + t.l.spec).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => sort === 'supplier' ? (a.l.supplier || '힣').localeCompare(b.l.supplier || '힣') || a.l.partNo.localeCompare(b.l.partNo) : sort === 'partNo' ? a.l.partNo.localeCompare(b.l.partNo) : sort === 'amount' ? b.amount - a.amount : b.lead - a.lead)
  const ready = (t: Target) => t.orderQty > 0 && t.appr !== '미승인' && !!t.l.supplier && t.l.price > 0
  const picked = shown.filter((t) => ready(t) && !excluded.has(t.l.id))
  const noSup = shown.filter((t) => t.orderQty > 0 && t.appr !== '미승인' && (!t.l.supplier || !t.l.price))
  const unappr = shown.filter((t) => t.appr === '미승인' && t.orderQty > 0)
  const capped = shown.filter((t) => t.cut > 0)
  const groups = useMemo(() => {
    const m = new Map<string, Target[]>()
    picked.forEach((t) => m.set(t.l.supplier, [...(m.get(t.l.supplier) ?? []), t]))
    return [...m.entries()].map(([name, list]) => ({ name, list, amount: list.reduce((a, t) => a + t.amount, 0), eco: list.some((t) => t.l.eco) }))
  }, [picked])
  const toggle = (id: string) => setExcluded((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const generate = () => {
    const drafts: Omit<PurchaseOrder, 'no'>[] = groups.map((g) => ({
      date: TODAY, supplier: g.name, projectNo: pj, unitCode: basis === 'Unit' ? unit : undefined, basis, dueDate: due, buyer: ME, status: '작성중',
      lines: g.list.map((t) => toPoLine(t.l, t.orderQty, s.units.find((u) => u.projectNo === pj && u.code === t.l.unitCode)?.version ?? 0)),
    }))
    const nos = createPOs(drafts)
    setCreated(nos); setExcluded(new Set())
    toast(`업체 ${nos.length}곳의 발주서 초안 ${nos.length}건을 만들었습니다.`)
  }
  const createdPos = s.orders.filter((o) => created.includes(o.no))

  return (
    <div className="screen">
      <PageHead crumb="구매" title="발주 생성" desc="발주 기준(프로젝트 = 1단계, Unit = 2단계)과 조건을 고르면, 그 아래 미발주 품목이 공급업체별 발주서 초안으로 한 번에 나뉩니다. 발주수량 = 소요량 × 수주대수 − 기발주 − 재고 사용. 만든 발주서는 바로 품의 상신합니다." />
      <div className="search-panel col">
        <div className="search-fields">
          <Field label="발주 기준" wide>
            <div className="seg">{(['프로젝트', 'Unit'] as const).map((b) => <button key={b} type="button" className={basis === b ? 'on' : ''} onClick={() => setBasis(b)}>{b === '프로젝트' ? '프로젝트 (1단계)' : 'Unit (2단계)'}</button>)}</div>
          </Field>
          <Field label="프로젝트"><select value={pj} onChange={(e) => { setPj(e.target.value); setUnit('01') }}>{s.projects.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name} ({p.qty}대)</option>)}</select></Field>
          {basis === 'Unit' && <Field label="Unit"><select value={unit} onChange={(e) => setUnit(e.target.value)}>{s.units.filter((u) => u.projectNo === pj).map((u) => <option key={u.code} value={u.code}>{u.code} {u.name} · {u.state}</option>)}</select></Field>}
          <Field label="공급업체"><select value={sup} onChange={(e) => setSup(e.target.value)}><option value="">전체</option>{SUP_NAMES.map((n) => <option key={n}>{n}</option>)}<option value="__none">업체 미정</option></select></Field>
          <Field label="품번/품명/형번"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색어" /></Field>
          <Field label="정렬"><select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="supplier">공급업체순</option><option value="partNo">품번순</option><option value="amount">금액 큰 순</option><option value="lead">리드타임 긴 순</option></select></Field>
          <Field label="희망 납기"><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        <div className="search-fields">
          <div className="chips">조달구분: {(['가공', '구매', '소재'] as Proc[]).map((p) => <label key={p} className={`chip ${procs.includes(p) ? 'on' : ''}`}><input type="checkbox" checked={procs.includes(p)} onChange={() => setProcs((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]))} />{p}</label>)}</div>
          <label className="chk"><input type="checkbox" checked={onlyRemain} onChange={(e) => setOnlyRemain(e.target.checked)} />미발주 잔량만</label>
          <label className="chk"><input type="checkbox" checked={useStock} onChange={(e) => setUseStock(e.target.checked)} />재고 차감 (구매품·소재)</label>
        </div>
      </div>
      {blocked.length > 0 && <div className="banner warn">배포되지 않은 Unit은 발주할 수 없습니다: {blocked.map((u) => `${u.code} ${u.name}(${u.state})`).join(', ')}. <a className="link" onClick={() => go('release')}>BOM 배포로 이동</a></div>}

      <div className="po-layout">
        <div className="po-left"><GridBar name="발주 생성" />
        <div className="content-card">
          <div className="card-head"><b>발주 대상 {shown.length}건</b><span className="muted">선택 {picked.length}건 · {fmt(picked.reduce((a, t) => a + t.amount, 0))}원</span></div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th className="c"><input type="checkbox" checked={picked.length > 0 && picked.length === shown.filter(ready).length} onChange={(e) => setExcluded(e.target.checked ? new Set() : new Set(shown.map((t) => t.l.id)))} /></th><th>공급업체</th><th>Unit</th><th>품번</th><th>도면</th><th>품명</th><th>규격/재질</th><th className="c">조달</th><th className="c">승인</th><th className="r">소요</th><th className="r">기발주</th><th className="r">재고사용</th><th className="r">발주수량</th><th className="r">단가</th><th className="r">금액</th></tr></thead>
              <tbody>
                {!shown.length && <tr><td colSpan={15} className="empty">조건에 맞는 미발주 품목이 없습니다.</td></tr>}
                {shown.map((t) => (
                  <tr key={t.l.id} className={`${!ready(t) && t.orderQty > 0 ? 'blocked' : ''} ${t.orderQty === 0 ? 'done' : ''} ${t.l.eco ? 'eco' : ''}`}>
                    <td className="c"><input type="checkbox" disabled={!ready(t)} checked={ready(t) && !excluded.has(t.l.id)} onChange={() => toggle(t.l.id)} /></td>
                    <td>{t.l.supplier || <Badge v="업체 미정" />}</td><td>{t.l.unitCode}</td><td>{t.l.partNo}{t.l.eco && <> <Badge v="설변" t="amber" /></>}</td><td>{t.l.proc === '가공' && <DrawIcons partNo={t.l.partNo} />}</td>
                    <td>{t.l.name}</td><td>{t.l.spec || t.l.material}</td><td className="c"><span className={`proc p-${t.l.proc}`}>{t.l.proc}</span></td>
                    <td className="c nowrap"><ApprovalBadge partNo={t.l.partNo} />{t.limitLeft !== undefined && <div className="muted small">잔여 {t.limitLeft}{t.cut > 0 ? ` · ${t.cut} 보류` : ''}</div>}</td>
                    <td className="r">{t.need}</td><td className="r">{t.ordered || ''}</td><td className="r">{t.stockUse || ''}</td><td className="r"><b>{t.orderQty}</b></td><td className="r">{t.l.price ? fmt(t.l.price) : '-'}</td><td className="r">{t.amount ? fmt(t.amount) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </div>
        <div className="po-side">
          <div className="side-card">
            <div className="side-title">업체별 발주서 미리보기</div>
            {groups.map((g) => (
              <div key={g.name} className="sup-card">
                <div className="li-top"><b>{g.name}</b>{g.eco && <Badge v="설변 포함" t="amber" />}</div>
                <div className="muted small">{g.list.length}품목 · {SUPPLIERS.find((x) => x.name === g.name)?.kind}</div>
                <div className="amt">{fmt(g.amount)}원</div>
              </div>
            ))}
            {noSup.length > 0 && (
              <div className="sup-card bad">
                <div className="li-top"><b>업체 미정</b><Badge v={`${noSup.length}품목`} t="red" /></div>
                <div className="muted small">공급업체나 단가가 비어 생성에서 제외됩니다.</div>
                <a className="link" onClick={() => go('mbom')}>구매 BOM에서 채우기 →</a>
              </div>
            )}
            {unappr.length > 0 && (
              <div className="sup-card bad">
                <div className="li-top"><b>승인 대기</b><Badge v={`${unappr.length}품목`} t="red" /></div>
                <div className="muted small">미승인 품목은 발주할 수 없습니다: {unappr.slice(0, 3).map((t) => t.l.partNo).join(', ')}{unappr.length > 3 ? ` 외 ${unappr.length - 3}` : ''}</div>
                <a className="link" onClick={() => go('price')}>품목 마스터에서 승인하기 →</a>
              </div>
            )}
            {capped.length > 0 && (
              <div className="sup-card warn">
                <div className="li-top"><b>한도승인 초과분 보류</b><Badge v={`${capped.length}품목`} t="amber" /></div>
                <div className="muted small">한도 수량까지만 발주서에 넣고 {capped.reduce((a, t) => a + t.cut, 0)}개는 보류합니다. 승인으로 바뀌면 나머지를 발주할 수 있습니다.</div>
              </div>
            )}
            {!groups.length && !noSup.length && !unappr.length && <div className="muted small">선택된 품목이 없습니다.</div>}
            <div className="sum-line"><span>합계 (부가세 별도)</span><b>{fmt(groups.reduce((a, g) => a + g.amount, 0))}원</b></div>
            <button className="btn primary block" disabled={!groups.length} onClick={generate}><Icon name="plus" />업체별 발주서 {groups.length}건 일괄 생성</button>
          </div>
          {createdPos.length > 0 && (
            <div className="side-card">
              <div className="side-title">방금 만든 발주서</div>
              {createdPos.map((o) => <div key={o.no} className="po-mini"><a className="link" onClick={() => go('polist', o.no)}>{o.no}</a><span>{o.supplier}</span><span className="r">{fmt(poAmount(o))}</span><Badge v={o.status} /></div>)}
              {createdPos.some((o) => o.status === '작성중') && <button className="btn primary block" onClick={() => setShowSubmit(true)}><Icon name="send" />품의 상신</button>}
              {createdPos.every((o) => o.status !== '작성중') && <button className="btn block" onClick={() => go('approval', createdPos[0].approvalNo)}>결재함에서 보기</button>}
            </div>
          )}
        </div>
      </div>
      {showSubmit && <SubmitPoModal pos={createdPos.filter((o) => o.status === '작성중')} onClose={() => setShowSubmit(false)} />}
    </div>
  )
}

/** 발주 품의 상신: 품의 1건으로 묶기(RPS) / 발주서별(FITO) */
export function SubmitPoModal({ pos, onClose }: { pos: PurchaseOrder[]; onClose: () => void }) {
  const { s, submit, toast, go } = usePlm()
  const [mode, setMode] = useState<'one' | 'each'>('one')
  const [line, setLine] = useState<keyof typeof LINES>('팀장')
  const p = s.projects.find((x) => x.no === pos[0]?.projectNo)
  const unitName = pos[0]?.unitCode ? s.units.find((u) => u.projectNo === p?.no && u.code === pos[0].unitCode)?.name : '전체 Unit'
  const total = pos.reduce((a, o) => a + poAmount(o), 0)
  const [title, setTitle] = useState(`[${p?.no} ${p?.name}] ${unitName} 자재 발주 품의`)
  const [opinion, setOpinion] = useState('')
  const go2 = () => {
    let first = ''
    if (mode === 'one') first = submit({ kind: '발주품의', title, refs: pos.map((o) => o.no), amount: total, opinion, line: LINES[line] })
    else pos.forEach((o, i) => { const no = submit({ kind: '발주품의', title: `${title} - ${o.supplier}`, refs: [o.no], amount: poAmount(o), opinion, line: LINES[line] }); if (!i) first = no })
    toast(mode === 'one' ? `품의 ${first}를 상신했습니다.` : `발주서별 품의 ${pos.length}건을 상신했습니다.`)
    onClose(); go('approval', first)
  }
  return (
    <Modal title="발주 품의 상신" onClose={onClose} wide foot={<><button className="btn" onClick={onClose}>취소</button><button className="btn primary" onClick={go2}><Icon name="send" />상신</button></>}>
      <div className="seg big">
        <button type="button" className={mode === 'one' ? 'on' : ''} onClick={() => setMode('one')}>품의 1건으로 묶기<small>발주서 {pos.length}건을 한 번에 결재</small></button>
        <button type="button" className={mode === 'each' ? 'on' : ''} onClick={() => setMode('each')}>발주서별 상신<small>업체마다 품의 {pos.length}건</small></button>
      </div>
      <div className="form-label">제목</div>
      <input className="ta-line" value={title} onChange={(e) => setTitle(e.target.value)} />
      <table className="tbl mt">
        <thead><tr><th>발주번호</th><th>공급업체</th><th className="r">품목</th><th className="r">금액</th><th>납기</th></tr></thead>
        <tbody>{pos.map((o) => <tr key={o.no}><td>{o.no}</td><td>{o.supplier}</td><td className="r">{o.lines.length}</td><td className="r">{fmt(poAmount(o))}</td><td>{o.dueDate}</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={3}>합계</td><td className="r">{fmt(total)}</td><td /></tr></tfoot>
      </table>
      <div className="form-label">결재선</div>
      <LinePicker value={line} onChange={setLine} />
      <div className="form-label">상신 의견</div>
      <textarea className="ta" value={opinion} onChange={(e) => setOpinion(e.target.value)} placeholder="예: 가공품 리드타임 고려해 금주 발주 필요" />
      <div className="hint">결재가 끝나면 발주서가 '발주확정'으로 바뀌고, 백엔드 연결 후에는 발주서 PDF와 가공품 도면 PDF가 공급업체에 메일로 발송됩니다.</div>
    </Modal>
  )
}

/** 발주서 관리 */
export function PoList() {
  const { s, focus, go, setPoStatus, setPoEta, toast, openViewer } = usePlm()
  const [st, setSt] = useState('')
  const [sup, setSup] = useState('')
  const [pj, setPj] = useState('')
  const [cur, setCur] = useState<string | undefined>(focus.polist)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [showSubmit, setShowSubmit] = useState(false)
  const [etaEdit, setEtaEdit] = useState<{ idx: number; from: string; to: string; reason: string; memo: string } | null>(null)
  const [etaLog, setEtaLog] = useState<number | null>(null)
  const etaOf = useEta()
  useEffect(() => { if (focus.polist) setCur(focus.polist) }, [focus.polist])
  const rows = s.orders.filter((o) => (!st || o.status === st) && (!sup || o.supplier === sup) && (!pj || o.projectNo === pj))
  const po = s.orders.find((o) => o.no === cur)
  const sel = s.orders.filter((o) => checked.has(o.no))
  const canSubmit = sel.length > 0 && sel.every((o) => o.status === '작성중' || o.status === '반려') && new Set(sel.map((o) => o.projectNo)).size === 1
  return (
    <div className="screen">
      <PageHead crumb="구매" title="발주서 관리" desc="발주서 상태(작성중 → 결재중 → 발주확정 / 반려·취소)를 관리합니다. 설계변경이 닿은 발주서는 '설변' 배지가 붙습니다.">
        <button className="btn primary" disabled={!canSubmit} onClick={() => setShowSubmit(true)}><Icon name="send" />품의 상신</button>
        <button className="btn" disabled={!sel.length || sel.some((o) => o.status === '발주확정' || o.status === '결재중')} onClick={() => { setPoStatus(sel.map((o) => o.no), '취소'); setChecked(new Set()); toast(`${sel.length}건을 취소했습니다.`) }}>취소</button>
        <button className="btn" onClick={() => window.print()}><Icon name="print" />인쇄</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields">
        <Field label="상태"><select value={st} onChange={(e) => setSt(e.target.value)}><option value="">전체</option>{['작성중', '결재중', '발주확정', '반려', '취소'].map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="공급업체"><select value={sup} onChange={(e) => setSup(e.target.value)}><option value="">전체</option>{SUP_NAMES.map((n) => <option key={n}>{n}</option>)}</select></Field>
        <Field label="프로젝트"><select value={pj} onChange={(e) => setPj(e.target.value)}><option value="">전체</option>{s.projects.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name}</option>)}</select></Field>
      </div></div>
      <div className="stat-row compact status-cards">{(['작성중', '결재중', '발주확정', '반려', '취소'] as const).map((k) => <Kpi key={k} label={k} value={s.orders.filter((o) => o.status === k && (!sup || o.supplier === sup) && (!pj || o.projectNo === pj)).length} tone={k === '결재중' ? 'warn' : k === '발주확정' ? 'good' : k === '반려' ? 'bad' : undefined} on={st === k} onClick={() => setSt(st === k ? '' : k)} />)}</div>
      <div className="po-layout">
        <div className="po-left"><GridBar name="발주서 관리" />
        <div className="content-card"><div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th /><th>발주번호</th><th>발주일</th><th>공급업체</th><th>프로젝트</th><th>기준</th><th className="r">품목</th><th className="r">금액</th><th>납기</th><th className="c">상태</th><th>품의</th></tr></thead>
            <tbody>{rows.map((o) => (
              <tr key={o.no} className={`click ${o.no === cur ? 'sel' : ''}`} onClick={() => setCur(o.no)}>
                <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={checked.has(o.no)} onChange={() => setChecked((x) => { const n = new Set(x); if (n.has(o.no)) n.delete(o.no); else n.add(o.no); return n })} /></td>
                <td><b>{o.no}</b>{o.ecoFlag && <> <Badge v="설변" t="amber" /></>}</td><td>{o.date}</td><td>{o.supplier}</td><td>{o.projectNo}</td><td>{o.basis}{o.unitCode ? ` ${o.unitCode}` : ''}</td>
                <td className="r">{o.lines.length}</td><td className="r">{fmt(poAmount(o))}</td><td>{o.dueDate}</td><td className="c"><Badge v={o.status} /></td>
                <td>{o.approvalNo && <a className="link" onClick={(e) => { e.stopPropagation(); go('approval', o.approvalNo) }}>{o.approvalNo}</a>}</td>
              </tr>))}</tbody>
          </table>
        </div></div>
        </div>
        <div className="po-side wide">
          {po ? (
            <div className="side-card po-doc">
              <PoTrack po={po} />
              <div className="po-title">발 주 서</div>
              <div className="po-meta"><div><span>발주번호</span><b>{po.no}</b></div><div><span>발주일</span>{po.date}</div><div><span>공급업체</span><b>{po.supplier}</b></div><div><span>납기</span>{po.dueDate}</div><div><span>프로젝트</span>{po.projectNo} {s.projects.find((p) => p.no === po.projectNo)?.name}</div><div><span>기준</span>{po.basis}{po.unitCode ? ` ${po.unitCode}` : ''}</div></div>
              {po.ecoFlag && <div className="banner warn">설계변경 {po.ecoFlag}의 대상 품목이 들어 있습니다. 공급업체에 변경 도면을 보내고 수량·사양을 확인하세요. <a className="link" onClick={() => go('eco', po.ecoFlag)}>ECO 보기</a></div>}
              <table className="tbl">
                <thead><tr><th>Unit</th><th>품번</th><th>도면</th><th>품명</th><th>규격/재질</th><th className="c">REV</th><th className="r">수량</th><th className="r">단가</th><th className="r">금액</th><th className="c" title="발주일 + 품목 마스터 L/T">납기예정(자동)</th><th className="c" title="자동값이 기본, 구매팀이 공급업체 회신에 맞춰 수정">납기예정(구매팀)</th></tr></thead>
                <tbody>{po.lines.map((l, i) => {
                  const e = lineEta(po, l, s.prices)
                  const lt = s.prices.find((p) => p.partNo === l.partNo)?.leadDays
                  const closed = po.status === '취소'
                  return <tr key={i}><td>{l.unitCode}</td><td><a className="link" onClick={() => openViewer(l.partNo)}>{l.partNo}</a></td><td>{l.proc === '가공' && <DrawIcons partNo={l.partNo} />}</td><td>{l.name}</td><td>{l.spec || l.material}</td><td className="c">{l.rev}</td><td className="r">{l.qty}</td><td className="r">{fmt(l.price)}</td><td className="r">{fmt(l.qty * l.price)}</td>
                    <td className="c nowrap">{e.auto}<div className="muted small">{lt ? `L/T ${lt}일` : '희망 납기'}</div></td>
                    {(() => { const w = etaOf(po.projectNo, l.unitCode, l.partNo); const late = w.woStart && !w.done && e.buyer > w.woStart ? dateDiff(w.woStart, e.buyer) : 0; return (
                    <td className={`c nowrap eta-cell ${e.changed ? 'changed' : ''} ${late ? 'late' : ''}`} title={late ? `${w.woNo} 착수일 ${w.woStart}보다 ${late}일 늦음` : ''}>
                      <input type="date" className="cell-in" value={e.buyer} disabled={closed} onChange={(ev) => ev.target.value && ev.target.value !== e.buyer && setEtaEdit({ idx: i, from: e.buyer, to: ev.target.value, reason: ETA_REASONS[0], memo: '' })} />
                      <div className="small">{e.changed && <Badge v={`${e.buyer > e.auto ? '+' : ''}${dateDiff(e.auto, e.buyer)}일`} t={e.buyer > e.auto ? 'amber' : 'green'} />}{late > 0 && <> <Badge v={`착수 +${late}일`} t="red" /></>}{(l.etaLog?.length ?? 0) > 0 && <> <span className="link" onClick={() => setEtaLog(i)}>이력 {l.etaLog!.length}</span></>}</div>
                    </td>) })()}</tr>
                })}</tbody>
                <tfoot><tr><td colSpan={8}>공급가액</td><td className="r">{fmt(poAmount(po))}</td><td colSpan={2} /></tr><tr><td colSpan={8}>부가세</td><td className="r">{fmt(Math.round(poAmount(po) * 0.1))}</td><td colSpan={2} /></tr><tr><td colSpan={8}>합계</td><td className="r"><b>{fmt(Math.round(poAmount(po) * 1.1))}</b></td><td colSpan={2} /></tr></tfoot>
              </table>
              <div className="muted small">BOM 버전 V{po.lines[0]?.bomVer ?? 0} 기준 · 가공품 {po.lines.filter((l) => l.proc === '가공').length}건은 도면 PDF 자동 첨부 대상</div>
            </div>
          ) : <div className="side-card muted">왼쪽에서 발주서를 고르면 내용이 보입니다.</div>}
        </div>
      </div>
      {showSubmit && <SubmitPoModal pos={sel} onClose={() => { setShowSubmit(false); setChecked(new Set()) }} />}
      {etaEdit && po && (() => { const l = po.lines[etaEdit.idx]; const auto = lineEta(po, l, s.prices).auto; return (
        <Modal mode="수정" title={`납기예정일 변경 · ${l.partNo}`} onClose={() => setEtaEdit(null)} foot={<><button className="btn" onClick={() => setEtaEdit(null)}>취소</button><button className="btn primary" onClick={() => { const reason = etaEdit.reason + (etaEdit.memo ? ` - ${etaEdit.memo}` : ''); setPoEta(po.no, etaEdit.idx, etaEdit.to, reason); toast(`${l.partNo} 납기예정일을 ${etaEdit.to}로 바꿨습니다. 설계·생산 화면에도 바로 반영됩니다.`); setEtaEdit(null) }}>저장</button></>}>
          <div className="muted">{po.no} · {po.supplier} · {l.name} {l.qty}개 · 자동 계산 {auto}</div>
          <div className="form-grid mt">
            <Field label="변경 전"><input readOnly value={etaEdit.from} /></Field>
            <Field label="변경 후"><input type="date" value={etaEdit.to} onChange={(e) => setEtaEdit({ ...etaEdit, to: e.target.value })} /></Field>
            <Field label="변경 사유"><select value={etaEdit.reason} onChange={(e) => setEtaEdit({ ...etaEdit, reason: e.target.value })}>{ETA_REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
            <Field label="메모 (선택)" wide><input value={etaEdit.memo} onChange={(e) => setEtaEdit({ ...etaEdit, memo: e.target.value })} placeholder="예: 공급사 담당 김OO 통화, 소재 입고 지연" /></Field>
          </div>
          {etaEdit.to !== auto && etaEdit.to === etaEdit.from ? null : etaEdit.to === auto && <div className="hint mt">자동 계산값과 같아 '자동'으로 되돌립니다.</div>}
        </Modal>) })()}
      {etaLog !== null && po && (
        <Modal mode="조회" title={`납기예정일 변경 이력 · ${po.lines[etaLog].partNo}`} onClose={() => setEtaLog(null)} foot={<button className="btn" onClick={() => setEtaLog(null)}>닫기</button>}>
          <table className="tbl"><thead><tr><th>변경일</th><th>담당</th><th>변경 전</th><th>변경 후</th><th className="r">차이</th><th>사유</th></tr></thead>
            <tbody>{[...(po.lines[etaLog].etaLog ?? [])].reverse().map((h, k) => <tr key={k}><td>{h.at}</td><td>{h.by}</td><td>{h.from}</td><td><b>{h.to}</b></td><td className={`r ${h.to > h.from ? 'bad' : ''}`}>{h.to > h.from ? '+' : ''}{dateDiff(h.from, h.to)}일</td><td className="wrap">{h.reason}</td></tr>)}</tbody></table>
          <div className="muted small mt">자동 계산값: {lineEta(po, po.lines[etaLog], s.prices).auto} (발주일 {po.date} + 품목 L/T)</div>
        </Modal>
      )}
    </div>
  )
}

/** 프로젝트·Unit별 발주 현황 */
export function PoStatus() {
  const { s, go } = usePlm()
  const [f, setF] = useState<'' | '완료' | '진행' | '미착수' | '배포전'>('')
  const all = s.units.map((u) => {
    const p = s.projects.find((x) => x.no === u.projectNo)!
    const lines = s.bom.filter((l) => l.projectNo === u.projectNo && l.unitCode === u.code && l.proc !== '조립')
    const total = lines.length
    const done = lines.filter((l) => orderedQty(s.orders, u.projectNo, u.code, l.partNo) + (s.stock[l.partNo] ?? 0) >= unitQty(l, s.bom.filter((x) => x.projectNo === u.projectNo && x.unitCode === u.code)) * p.qty).length
    const pos = s.orders.filter((o) => o.projectNo === u.projectNo && o.status !== '취소' && o.lines.some((l) => l.unitCode === u.code))
    const amt = pos.reduce((a, o) => a + o.lines.filter((l) => l.unitCode === u.code).reduce((b, l) => b + l.qty * l.price, 0), 0)
    const est = lines.reduce((a, l) => a + unitQty(l, s.bom.filter((x) => x.projectNo === u.projectNo && x.unitCode === u.code)) * p.qty * l.price, 0)
    return { u, p, total, done, rate: total ? Math.round((done / total) * 100) : 0, confirmed: pos.filter((o) => o.status === '발주확정').length, pending: pos.filter((o) => o.status === '결재중' || o.status === '작성중').length, amt, est }
  })
  const kind = (r: (typeof all)[number]) => (r.u.state !== '배포' && r.u.state !== '개정중' ? '배포전' : r.rate >= 100 ? '완료' : r.rate > 0 ? '진행' : '미착수')
  const rows = all.filter((r) => !f || kind(r) === f)
  return (
    <div className="screen">
      <PageHead crumb="구매" title="발주 현황" desc="프로젝트·Unit별로 BOM 대비 발주 진행률, 발주 금액과 예상 재료비를 봅니다." />
      <div className="stat-row compact status-cards">
        {([['완료', '발주 완료 Unit', 'good'], ['진행', '발주 진행 중', 'warn'], ['미착수', '발주 미착수 (배포됨)', 'bad'], ['배포전', 'BOM 배포 전', undefined]] as const).map(([k, l, tone]) => <Kpi key={k} label={l} value={all.filter((r) => kind(r) === k).length} tone={tone} on={f === k} onClick={() => setF(f === k ? '' : k)} />)}
        <Kpi label="발주 금액 합계" value={`${(all.reduce((a, r) => a + r.amt, 0) / 1e6).toFixed(1)}백만`} />
      </div>
      <GridBar name="발주 현황" />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>프로젝트</th><th>Unit</th><th className="c">BOM</th><th className="r">품목</th><th className="r">발주완료</th><th style={{ width: 160 }}>발주율</th><th className="r">확정 발주서</th><th className="r">진행 중</th><th className="r">발주 금액</th><th className="r">예상 재료비</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={unitKey(r.u.projectNo, r.u.code)}>
              <td>{r.p.no} {r.p.name}</td><td>{r.u.code} {r.u.name}</td><td className="c"><Badge v={r.u.state} /></td><td className="r">{r.total}</td><td className="r">{r.done}</td>
              <td><div className="pct"><div className="pct-bar"><i style={{ width: `${r.rate}%` }} /></div><span>{r.rate}%</span></div></td>
              <td className="r">{r.confirmed || ''}</td><td className="r">{r.pending || ''}</td><td className="r">{fmt(r.amt)}</td><td className="r muted">{fmt(r.est)}</td>
              <td>{r.u.state === '배포' && r.rate < 100 && <button className="btn sm" onClick={() => go('pocreate')}>발주 생성</button>}</td>
            </tr>))}</tbody>
        </table>
      </div></div>
    </div>
  )
}

/** 2안 상세 머리: 발주서 진행 단계 + 금액·입고 요약 */
function PoTrack({ po }: { po: PurchaseOrder }) {
  const { o } = useOps()
  const { go } = usePlm()
  const rc = o.receipts.filter((r) => r.poNo === po.no)
  const ord = po.lines.reduce((a, l) => a + l.qty, 0)
  const got = rc.reduce((a, r) => a + r.lines.reduce((b, l) => b + l.qty, 0), 0)
  const pass = rc.filter((r) => r.status !== '검사대기').reduce((a, r) => a + r.lines.reduce((b, l) => b + l.qty - l.defect, 0), 0)
  const steps = ['작성중', '결재중', '발주확정', '입고', '검사완료']
  const idx = po.status === '반려' || po.status === '취소' ? 1 : got >= ord && ord ? (rc.every((r) => r.status !== '검사대기') ? 5 : 4) : got ? 3 : steps.indexOf(po.status)
  return (
    <div className="po-track">
      <div className="stepper">{steps.map((x, i) => <div key={x} className={i < idx ? 'done' : i === idx ? ((po.status === '반려' || po.status === '취소') ? 'bad' : 'now') : ''}><i>{i < idx ? '✓' : i + 1}</i>{i === 1 && (po.status === '반려' || po.status === '취소') ? po.status : x}</div>)}</div>
      <div className="mds-amt"><div><span>합계 (VAT 포함)</span><b>{fmt(Math.round(poAmount(po) * 1.1))}</b></div><div><span>입고 수량</span><b className={got < ord ? 'warn' : 'good'}>{got} / {ord}</b></div><div><span>검사 합격</span><b>{pass}</b></div></div>
      {rc.length > 0 && <div className="muted small">입고: {rc.map((r) => <a key={r.no} className="link" onClick={() => go('receive', po.projectNo)}>{r.no}({r.status}) </a>)}</div>}
    </div>
  )
}
