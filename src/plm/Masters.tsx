import { useState } from 'react'
import { Icon } from '../Icon'
import { DESIGNERS, QC_STAFF, SUPPLIERS, fmt, inspQty, unitKey, type InspType, type PriceInfo } from './model'
import { GridBar, InspBadge, Kpi, useChecks } from '../ops/ui'

const INSP: InspType[] = ['전수', '샘플', '무검사']
import { usePlm } from './store'
import { Badge, Field, Modal, PageHead } from './ui'

/** 수주·프로젝트 등록 + Unit 구성 */
export function ProjectUnits() {
  const { s, go, addUnit, toast } = usePlm()
  const [pj, setPj] = useState('1248')
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({ name: '', designer: DESIGNERS[0], copy: '' })
  const p = s.projects.find((x) => x.no === pj)!
  const units = s.units.filter((u) => u.projectNo === pj)
  return (
    <div className="screen">
      <PageHead crumb="영업·프로젝트" title="프로젝트·Unit 구성" desc="수주한 설비를 프로젝트(1단계)로 등록하고, 설계 단위인 Unit(2단계)을 나눠 담당 설계자를 정합니다. 기존 Unit을 템플릿으로 복사하면 품번이 새 프로젝트-Unit 번호로 바뀌어 들어옵니다.">
        <button className="btn primary" onClick={() => setShow(true)}><Icon name="plus" />Unit 추가</button>
      </PageHead>
      <div className="split">
        <div className="list-panel">
          {s.projects.map((x) => (
            <div key={x.no} className={`list-item ${x.no === pj ? 'on' : ''}`} onClick={() => setPj(x.no)}>
              <div className="li-top"><b>{x.no}</b><Badge v={x.status} t="blue" /></div>
              <div className="li-title">{x.name}</div>
              <div className="muted small">{x.customer} · {x.qty}대 · 납기 {x.due}</div>
            </div>
          ))}
        </div>
        <div className="content-card scroll">
          <div className="pad">
            <div className="form-grid">
              <Field label="프로젝트번호"><input readOnly value={p.no} /></Field>
              <Field label="프로젝트명" wide><input readOnly value={p.name} /></Field>
              <Field label="고객사"><input readOnly value={p.customer} /></Field>
              <Field label="설비명"><input readOnly value={p.equipment} /></Field>
              <Field label="수주 대수"><input readOnly value={`${p.qty}대`} /></Field>
              <Field label="수주일"><input readOnly value={p.orderDate} /></Field>
              <Field label="납기"><input readOnly value={p.due} /></Field>
              <Field label="PM"><input readOnly value={p.pm} /></Field>
            </div>
            <div className="section-title">Unit 구성 ({units.length})</div>
            <table className="tbl">
              <thead><tr><th>Unit</th><th>Unit명</th><th>설계 담당</th><th className="c">BOM 상태</th><th className="c">버전</th><th className="r">품목</th><th /></tr></thead>
              <tbody>{units.map((u) => (
                <tr key={u.code}><td>{p.no}-{u.code}</td><td>{u.name}</td><td>{u.designer}</td><td className="c"><Badge v={u.state} /></td><td className="c">V{u.version}</td><td className="r">{s.bom.filter((l) => l.projectNo === pj && l.unitCode === u.code).length}</td>
                  <td><button className="btn sm" onClick={() => go('bom', unitKey(pj, u.code))}>BOM 열기</button></td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      </div>
      {show && (
        <Modal title={`${p.no} Unit 추가`} onClose={() => setShow(false)} foot={<><button className="btn" onClick={() => setShow(false)}>취소</button><button className="btn primary" disabled={!form.name} onClick={() => { addUnit(pj, form.name, form.designer, form.copy || undefined); setShow(false); toast(`${form.name}을 추가했습니다.`) }}>추가</button></>}>
          <div className="form-grid">
            <Field label="Unit명"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="예: 검사 Unit" /></Field>
            <Field label="설계 담당"><select value={form.designer} onChange={(e) => setForm({ ...form, designer: e.target.value })}>{DESIGNERS.map((d) => <option key={d}>{d}</option>)}</select></Field>
            <Field label="템플릿 복사 (선택)" wide><select value={form.copy} onChange={(e) => setForm({ ...form, copy: e.target.value })}><option value="">빈 Unit</option>{s.units.map((u) => <option key={unitKey(u.projectNo, u.code)} value={unitKey(u.projectNo, u.code)}>{unitKey(u.projectNo, u.code)} {u.name}</option>)}</select></Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function PriceMaster() {
  const { s, setPrices, toast } = usePlm()
  const [q, setQ] = useState('')
  const [it, setIt] = useState<'' | InspType>('')
  const [who, setWho] = useState('')
  const [edit, setEdit] = useState<{ keys: string[]; v: Pick<PriceInfo, 'insp' | 'sampleRate' | 'sampleMin' | 'qc'> } | null>(null)
  const name = (pn: string) => s.bom.find((l) => l.partNo === pn)?.name ?? ''
  const rows = s.prices.filter((p) => (!q || (p.partNo + p.supplier + name(p.partNo)).toLowerCase().includes(q.toLowerCase())) && (!it || p.insp === it) && (!who || p.qc === who))
  const chk = useChecks(rows.map((p) => p.partNo))
  const open = (keys: string[]) => { const p = s.prices.find((x) => x.partNo === keys[0])!; setEdit({ keys, v: { insp: p.insp, sampleRate: p.sampleRate || 10, sampleMin: p.sampleMin || 2, qc: p.qc === '-' ? QC_STAFF[0] : p.qc } }) }
  const save = () => {
    if (!edit) return
    const v = edit.v.insp === '무검사' ? { insp: edit.v.insp, sampleRate: 0, sampleMin: 0, qc: '-' } : edit.v.insp === '전수' ? { ...edit.v, sampleRate: 0, sampleMin: 0 } : edit.v
    setPrices(edit.keys, v); toast(`${edit.keys.length}개 품목의 검사 기준을 저장했습니다. 다음 입고부터 적용됩니다.`); setEdit(null); chk.clear()
  }
  return (
    <div className="screen">
      <PageHead crumb="구매" title="품목·단가 마스터" desc="품목별 주 구매처·단가·리드타임과 수입검사 기준(전수/샘플/무검사, 품질담당자)입니다. 입고 등록 시 이 기준으로 검사 대상과 담당자가 자동으로 정해지고, 무검사 품목은 바로 재고에 들어갑니다." />
      <div className="search-panel"><div className="search-fields">
        <Field label="품번/품명/업체"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색어" /></Field>
        <Field label="검사구분"><select value={it} onChange={(e) => setIt(e.target.value as '' | InspType)}><option value="">전체</option>{INSP.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="품질담당"><select value={who} onChange={(e) => setWho(e.target.value)}><option value="">전체</option>{[...QC_STAFF, '-'].map((x) => <option key={x} value={x}>{x === '-' ? '없음(무검사)' : x}</option>)}</select></Field>
      </div><div className="stat-row compact">{INSP.map((x) => <Kpi key={x} label={x} value={s.prices.filter((p) => p.insp === x).length} onClick={() => setIt(it === x ? '' : x)} />)}</div></div>
      <GridBar name="품목단가마스터" total={rows.length} picked={chk.picked.length}>
        <button className="btn" disabled={!chk.picked.length} onClick={() => open(chk.picked)}>선택 품목 검사 기준 일괄 지정</button>
      </GridBar>
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>품번</th><th>품명</th><th>주 구매처</th><th className="r">단가</th><th className="r">리드타임(일)</th><th className="c">검사구분</th><th>샘플 기준</th><th>품질담당자</th><th /></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.partNo} className={`click ${chk.has(p.partNo) ? 'checked' : ''}`} onClick={() => open([p.partNo])}>
              {chk.cell(p.partNo)}<td>{p.partNo}</td><td>{name(p.partNo)}</td><td>{p.supplier}</td><td className="r">{fmt(p.price)}</td><td className="r">{p.leadDays}</td>
              <td className="c"><InspBadge p={p} /></td><td>{p.insp === '샘플' ? `${p.sampleRate}% · 최소 ${p.sampleMin}개` : ''}</td><td>{p.qc}</td><td><button className="btn sm">수정</button></td>
            </tr>))}</tbody>
        </table>
      </div></div>
      {edit && (
        <Modal title={edit.keys.length > 1 ? `검사 기준 일괄 수정 (${edit.keys.length}품목)` : `${edit.keys[0]} 검사 기준 수정`} onClose={() => setEdit(null)} foot={<><button className="btn" onClick={() => setEdit(null)}>취소</button><button className="btn primary" onClick={save}>저장</button></>}>
          {edit.keys.length === 1 && <div className="muted">{name(edit.keys[0])} · {s.prices.find((x) => x.partNo === edit.keys[0])?.supplier}</div>}
          <div className="form-grid mt">
            <Field label="검사구분" wide><div className="seg">{INSP.map((x) => <button key={x} type="button" className={edit.v.insp === x ? 'on' : ''} onClick={() => setEdit({ ...edit, v: { ...edit.v, insp: x } })}>{x}</button>)}</div></Field>
            {edit.v.insp === '샘플' && <>
              <Field label="샘플 비율 (%)"><input type="number" min={1} max={100} value={edit.v.sampleRate} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, sampleRate: Number(e.target.value) } })} /></Field>
              <Field label="최소 수량 (개)"><input type="number" min={1} value={edit.v.sampleMin} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, sampleMin: Number(e.target.value) } })} /></Field></>}
            {edit.v.insp !== '무검사' && <Field label="품질담당자"><select value={edit.v.qc} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, qc: e.target.value } })}>{QC_STAFF.map((x) => <option key={x}>{x}</option>)}</select></Field>}
          </div>
          <div className="hint mt">{edit.v.insp === '전수' ? '입고 수량 전부를 검사합니다. 가공품·핵심 부품에 권장합니다.' : edit.v.insp === '샘플' ? `입고 수량의 ${edit.v.sampleRate}%(최소 ${edit.v.sampleMin}개)를 검사합니다. 예: 20개 입고 → ${inspQty({ insp: '샘플', sampleRate: edit.v.sampleRate, sampleMin: edit.v.sampleMin }, 20)}개 검사` : '검사 없이 입고 즉시 재고에 들어갑니다. 볼트·너트 같은 표준품에 권장합니다.'}</div>
        </Modal>
      )}
    </div>
  )
}

export function SupplierMaster() {
  const { s } = usePlm()
  return (
    <div className="screen">
      <PageHead crumb="구매" title="공급업체 관리" desc="공급업체 기본 정보와 발주 메일 주소, 결제 조건입니다. 결재가 끝난 발주서는 이 주소로 발송됩니다." />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>업체명</th><th>구분</th><th>담당자</th><th>연락처</th><th>발주 메일</th><th>결제 조건</th><th className="r">진행 발주</th><th className="r">발주 금액</th></tr></thead>
          <tbody>{SUPPLIERS.map((x) => { const pos = s.orders.filter((o) => o.supplier === x.name && o.status !== '취소'); return <tr key={x.name}><td><b>{x.name}</b></td><td>{x.kind}</td><td>{x.manager}</td><td>{x.tel}</td><td>{x.email}</td><td>{x.terms}</td><td className="r">{pos.length}</td><td className="r">{fmt(pos.reduce((a, o) => a + o.lines.reduce((b, l) => b + l.qty * l.price, 0), 0))}</td></tr> })}</tbody>
        </table>
      </div></div>
    </div>
  )
}
