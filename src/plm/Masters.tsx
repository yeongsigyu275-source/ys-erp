import { useState } from 'react'
import { Icon } from '../Icon'
import { DESIGNERS, SUPPLIERS, fmt, unitKey } from './model'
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
  const { s } = usePlm()
  const [q, setQ] = useState('')
  const rows = s.prices.filter((p) => !q || (p.partNo + p.supplier).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="screen">
      <PageHead crumb="구매" title="품목·단가 마스터" desc="품목별 주 구매처와 단가, 리드타임입니다. 구매 BOM의 업체·단가 자동 채움과 발주 생성의 업체별 분할이 이 마스터를 씁니다 (SAP 정보 레코드·소스 리스트 방식)." />
      <div className="search-panel"><div className="search-fields"><Field label="품번/공급업체"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색어" /></Field></div></div>
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>품번</th><th>품명</th><th>주 구매처</th><th className="r">단가</th><th className="r">리드타임(일)</th></tr></thead>
          <tbody>{rows.map((p) => <tr key={p.partNo}><td>{p.partNo}</td><td>{s.bom.find((l) => l.partNo === p.partNo)?.name}</td><td>{p.supplier}</td><td className="r">{fmt(p.price)}</td><td className="r">{p.leadDays}</td></tr>)}</tbody>
        </table>
      </div></div>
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
