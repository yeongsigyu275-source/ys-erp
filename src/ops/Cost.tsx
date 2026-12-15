import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, fmt, poAmount } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Field, Modal, PageHead } from '../plm/ui'
import { LABOR_RATE, PRIOR_LABOR, won, type Budget, type Expense } from './model'
import { projectCost, useOps } from './store'
import { AttachCell, AttachPanel } from '../attach/ui'
import { useAttach } from '../attach/store'
import { GridBar, Kpi, ProjectSelect, num, useChecks } from './ui'

const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <div className="cbar"><i style={{ width: `${Math.min(100, v / Math.max(1, max) * 100)}%`, background: color }} /></div>

/** 프로젝트 원가: 실행예산 대비 실적 (재료비=발주확정, 노무비=작업 실적, 경비=경비 등록) */
export function CostScreen() {
  const { s, focus, go, toast } = usePlm()
  const { o, setBudget } = useOps()
  const [pj, setPj] = useState(focus.cost ?? '1251')
  const [edit, setEdit] = useState<Budget | null>(null)
  useEffect(() => { if (focus.cost) setPj(focus.cost) }, [focus.cost])
  const all = o.orders.map((x) => ({ so: x, c: projectCost(x.projectNo, o, s.orders), p: s.projects.find((y) => y.no === x.projectNo) }))
  const cur = all.find((x) => x.so.projectNo === pj) ?? all[0]
  const c = cur.c
  const b = c.budget
  const rows = b ? [
    { k: '재료비', plan: b.material, act: c.material, note: `발주확정 ${won(c.po)} + 이관·기타 ${won(c.matExp)}` },
    { k: '노무비', plan: b.labor, act: c.labor, note: `작업 실적 ${c.hours}h × ${won(LABOR_RATE)} (잔업·특근 1.5배)${PRIOR_LABOR[cur.so.projectNo] ? ' + 이관 공수' : ''}` },
    { k: '경비', plan: b.expense, act: c.expense, note: '외주·운송·출장·기타' },
  ] : []
  const pos = s.orders.filter((x) => x.projectNo === cur.so.projectNo && x.status === '발주확정')
  const bySup = Object.entries(pos.reduce<Record<string, number>>((a, x) => { a[x.supplier] = (a[x.supplier] ?? 0) + poAmount(x); return a }, {})).sort((a, b2) => b2[1] - a[1])
  return (
    <div className="screen">
      <PageHead crumb="원가" title="프로젝트 원가" desc="수주 시 견적 원가로 잡힌 실행예산과 실제 원가를 비교합니다. 재료비는 발주확정 금액, 노무비는 작업 실적 공수, 경비는 경비 등록·출하 운송비에서 자동으로 집계됩니다.">
        <button className="btn" onClick={() => b && setEdit({ ...b })}><Icon name="edit" />실행예산 수정</button>
        <button className="btn primary" onClick={() => go('expense', `new:${cur.so.projectNo}`)}><Icon name="plus" />경비 등록</button>
      </PageHead>
      <div className="content-card" style={{ minHeight: 0, flex: 'none' }}><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>프로젝트</th><th className="c">단계</th><th className="r">수주금액</th><th className="r">실행예산</th><th className="r">원가 실적</th><th className="r">예산 소진율</th><th className="r">현재 손익</th><th className="r">예상 이익률(예산 기준)</th></tr></thead>
          <tbody>{all.map(({ so, c: x, p }) => (
            <tr key={so.no} className={`click ${so.projectNo === cur.so.projectNo ? 'sel' : ''}`} onClick={() => setPj(so.projectNo)}>
              <td><b>{so.projectNo}</b> {so.title}</td><td className="c">{p && <Badge v={p.status} />}</td><td className="r">{fmt(x.revenue)}</td><td className="r">{fmt(x.budgetTotal)}</td><td className="r">{fmt(x.total)}</td>
              <td className={`r ${x.total > x.budgetTotal ? 'bad' : ''}`}>{Math.round(x.total / Math.max(1, x.budgetTotal) * 100)}%</td><td className="r">{fmt(x.revenue - x.total)}</td><td className="r">{Math.round((1 - Math.max(x.total, x.budgetTotal) / Math.max(1, x.revenue)) * 100)}%</td>
            </tr>))}</tbody>
        </table>
      </div></div>
      <div className="po-layout">
        <div className="content-card scroll" style={{ minHeight: 0 }}><div className="pad">
          <div className="row-end"><h2 className="doc-title">{cur.so.projectNo} {cur.so.title}</h2><span className="muted">{cur.so.customer} · 수주 {won(c.revenue)}원</span></div>
          <div className="stat-row mt">
            <Kpi label="수주금액" value={`${won(c.revenue / 1e6)}백만`} />
            <Kpi label="실행예산" value={`${won(c.budgetTotal / 1e6)}백만`} sub={`목표 이익률 ${Math.round((1 - c.budgetTotal / Math.max(1, c.revenue)) * 100)}%`} />
            <Kpi label="원가 실적" value={`${won(c.total / 1e6)}백만`} tone={c.total > c.budgetTotal ? 'bad' : undefined} sub={`예산의 ${Math.round(c.total / Math.max(1, c.budgetTotal) * 100)}%`} />
            <Kpi label="잔여 예산" value={`${won((c.budgetTotal - c.total) / 1e6)}백만`} tone={c.budgetTotal - c.total < 0 ? 'bad' : 'good'} />
          </div>
          <table className="tbl mt">
            <thead><tr><th>원가 요소</th><th className="r">예산</th><th className="r">실적</th><th style={{ width: 220 }}>소진</th><th className="r">차이</th><th>집계 근거</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.k}><td><b>{r.k}</b></td><td className="r">{fmt(r.plan)}</td><td className="r">{fmt(r.act)}</td><td><Bar v={r.act} max={r.plan} color={r.act > r.plan ? '#d64545' : '#2563c9'} /> <span className="small muted">{Math.round(r.act / Math.max(1, r.plan) * 100)}%</span></td><td className={`r ${r.plan - r.act < 0 ? 'bad' : ''}`}>{fmt(r.plan - r.act)}</td><td className="muted small">{r.note}</td></tr>))}</tbody>
            <tfoot><tr><td>합계</td><td className="r">{fmt(c.budgetTotal)}</td><td className="r">{fmt(c.total)}</td><td /><td className="r">{fmt(c.budgetTotal - c.total)}</td><td /></tr></tfoot>
          </table>
        </div></div>
        <div className="content-card scroll" style={{ minHeight: 0 }}><div className="pad">
          <div className="section-title" style={{ marginTop: 0 }}>업체별 발주 금액 (재료비)</div>
          {bySup.length ? bySup.map(([k, v]) => <div key={k} className="sup-line"><span>{k}</span><Bar v={v} max={bySup[0][1]} color="#4fa3a5" /><b>{won(v)}</b></div>) : <div className="muted small">발주확정 건이 없습니다.</div>}
          <div className="section-title">경비 내역</div>
          <table className="tbl nono"><tbody>{o.expenses.filter((e) => e.projectNo === cur.so.projectNo).map((e) => <tr key={e.id}><td>{e.date}</td><td>{e.category}</td><td>{e.desc}</td><td className="r">{fmt(e.amount)}</td></tr>)}</tbody></table>
        </div></div>
      </div>
      {edit && (
        <Modal title={`${edit.projectNo} 실행예산 수정`} onClose={() => setEdit(null)} foot={<><button className="btn" onClick={() => setEdit(null)}>취소</button><button className="btn primary" onClick={() => { setBudget(edit); setEdit(null); toast('실행예산을 저장했습니다.') }}>저장</button></>}>
          <div className="form-grid">
            {(['material', 'labor', 'expense'] as const).map((k) => <Field key={k} label={{ material: '재료비', labor: '노무비', expense: '경비' }[k]}><input value={fmt(edit[k])} onChange={(e) => setEdit({ ...edit, [k]: num(e.target.value) })} /></Field>)}
            <Field label="합계"><input readOnly value={fmt(edit.material + edit.labor + edit.expense)} /></Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** 경비 관리: 조회 화면 + [경비 등록] 등록 창 */
export function ExpenseScreen() {
  const { focus, toast } = usePlm()
  const { o, addExpense } = useOps()
  const { rebind, discard } = useAttach()
  const [pj, setPj] = useState('')
  const [cat, setCat] = useState('')
  const [f, setF] = useState<Omit<Expense, 'id'> | null>(null)
  const open = (projectNo: string) => setF({ date: TODAY, projectNo: projectNo || '1251', category: '출장비', desc: '', amount: 0 })
  useEffect(() => { if (focus.expense?.startsWith('new:')) { const p = focus.expense.slice(4); setPj(p); open(p) } }, [focus.expense])
  const rows = o.expenses.filter((e) => (!pj || e.projectNo === pj) && (!cat || e.category === cat)).sort((a, b) => b.date.localeCompare(a.date))
  const chk = useChecks(rows.map((e) => String(e.id)))
  return (
    <div className="screen">
      <PageHead crumb="원가" title="경비 관리" desc="외주 가공·도장, 운송, 출장 등 프로젝트에 직접 들어간 경비 내역입니다. 새 경비는 [경비 등록]으로 등록하며, 등록 즉시 프로젝트 원가에 반영됩니다.">
        <button className="btn primary" onClick={() => open(pj)}><Icon name="plus" />경비 등록</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields">
        <Field label="프로젝트"><ProjectSelect all value={pj} onChange={setPj} /></Field>
        <Field label="구분"><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">전체</option>{['재료비', '외주비', '운송비', '출장비', '기타경비'].map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div><div className="stat-row compact"><Kpi label="건수" value={rows.length} /><Kpi label="합계" value={`${fmt(rows.reduce((a, e) => a + e.amount, 0))}원`} /></div></div>
      <GridBar name="경비내역" total={rows.length} picked={chk.picked.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl"><thead><tr>{chk.head}<th>일자</th><th>프로젝트</th><th className="c">구분</th><th>내용</th><th className="r">금액</th><th className="c">증빙</th></tr></thead>
          <tbody>{rows.map((e) => <tr key={e.id} className={chk.has(String(e.id)) ? 'checked' : ''}>{chk.cell(String(e.id))}<td>{e.date}</td><td>{e.projectNo}</td><td className="c"><Badge v={e.category} t="gray" /></td><td>{e.desc}</td><td className="r">{fmt(e.amount)}</td><AttachCell entity="expense" refId={String(e.id)} label={e.desc} /></tr>)}</tbody>
          <tfoot><tr><td /><td colSpan={4} className="c">합계</td><td className="r">{fmt(rows.reduce((a, e) => a + e.amount, 0))}</td><td /></tr></tfoot></table>
      </div></div>
      {f && (
        <Modal title="경비 등록" onClose={() => { discard('expense', 'new'); setF(null) }} foot={<><button className="btn" onClick={() => { discard('expense', 'new'); setF(null) }}>취소</button><button className="btn primary" disabled={!f.desc || !f.amount} onClick={() => { const id = addExpense(f); rebind('expense', 'new', String(id)); setF(null); setPj(f.projectNo); toast(`${f.projectNo} ${f.category} ${fmt(f.amount)}원을 등록했습니다.`) }}><Icon name="save" />등록</button></>}>
          <div className="form-grid">
            <Field label="프로젝트" wide><ProjectSelect value={f.projectNo} onChange={(v) => setF({ ...f, projectNo: v })} /></Field>
            <Field label="일자"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="구분"><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as Expense['category'] })}>{['외주비', '운송비', '출장비', '기타경비', '재료비'].map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="금액 (원)"><input value={f.amount ? fmt(f.amount) : ''} onChange={(e) => setF({ ...f, amount: num(e.target.value) })} placeholder="0" /></Field>
            <Field label="내용" wide><input value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder="예: 설치 출장 2명 3일" /></Field>
          </div>
          <div className="hint mt">내용과 금액을 입력하면 [등록]이 활성화됩니다.</div>
          <AttachPanel entity="expense" refId="new" title="증빙 (영수증·세금계산서·견적서)" hint="영수증 사진이나 세금계산서 PDF를 끌어다 놓으면 경비와 함께 저장됩니다." />
        </Modal>
      )}
    </div>
  )
}
