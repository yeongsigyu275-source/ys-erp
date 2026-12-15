import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, fmt, poAmount } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Field, Modal, PageHead } from '../plm/ui'
import { LABOR_RATE, PRIOR_LABOR, logCost, won, type Budget, type Expense } from './model'
import { projectCost, useOps } from './store'
import { AttachCell, AttachPanel } from '../attach/ui'
import { useAttach } from '../attach/store'
import { GridBar, Jump, Kpi, ProjectSelect, num, useChecks } from './ui'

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
  const woNos = new Set(o.wos.filter((w) => w.projectNo === cur.so.projectNo).map((w) => w.no))
  const labor = o.logs.filter((l) => woNos.has(l.woNo)).sort((x, y) => y.date.localeCompare(x.date))
  const exps = o.expenses.filter((e) => e.projectNo === cur.so.projectNo).sort((x, y) => y.date.localeCompare(x.date))
  const bySup = Object.entries(pos.reduce<Record<string, number>>((a, x) => { a[x.supplier] = (a[x.supplier] ?? 0) + poAmount(x); return a }, {})).sort((a, b2) => b2[1] - a[1])
  return (
    <div className="screen">
      <PageHead crumb="원가" title="프로젝트 원가" desc="수주 시 견적 원가로 잡힌 실행예산과 실제 원가를 비교합니다. 재료비는 발주확정 금액, 노무비는 작업 실적 공수, 경비는 경비 등록·출하 운송비에서 자동으로 집계됩니다.">
        <button className="btn" onClick={() => b && setEdit({ ...b })}><Icon name="edit" />실행예산 수정</button>
        <button className="btn primary" onClick={() => go('expense', `new:${cur.so.projectNo}`)}><Icon name="plus" />경비 등록</button>
      </PageHead>
      <div className="pj-cards">{all.map(({ so, c: x, p }) => {
        const rate = Math.round(x.total / Math.max(1, x.budgetTotal) * 100)
        return (
          <div key={so.no} className={`pj-card ${so.projectNo === cur.so.projectNo ? 'on' : ''}`} onClick={() => setPj(so.projectNo)} role="button">
            <div className="row-end"><b>{so.projectNo}</b>{p && <Badge v={p.status} />}</div>
            <div className="muted small" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{so.title}</div>
            <div className="row-end"><span className={`pc-rate ${x.total > x.budgetTotal ? 'over' : ''}`}>{rate}%</span><span className="muted small">예산 소진</span></div>
            <Bar v={x.total} max={x.budgetTotal} color={x.total > x.budgetTotal ? '#d64545' : 'var(--navy)'} />
            <div className="muted small">손익 {won((x.revenue - x.total) / 1e6)}백만 · 예상 이익률 {Math.round((1 - Math.max(x.total, x.budgetTotal) / Math.max(1, x.revenue)) * 100)}%</div>
          </div>)
      })}</div>
      <div className="content-card cost-detail" style={{ minHeight: 0, flex: 'none' }}><div className="pad">
        <div className="row-end"><h2 className="doc-title">{cur.so.projectNo} {cur.so.title}</h2><span className="muted">{cur.so.customer} · 수주 {won(c.revenue)}원</span></div>
        <div className="cost-top mt">
          <div className="stat-row">
            <Kpi label="수주금액" value={`${won(c.revenue / 1e6)}백만`} />
            <Kpi label="실행예산" value={`${won(c.budgetTotal / 1e6)}백만`} sub={`목표 이익률 ${Math.round((1 - c.budgetTotal / Math.max(1, c.revenue)) * 100)}%`} />
            <Kpi label="원가 실적" value={`${won(c.total / 1e6)}백만`} tone={c.total > c.budgetTotal ? 'bad' : undefined} sub={`예산의 ${Math.round(c.total / Math.max(1, c.budgetTotal) * 100)}%`} />
            <Kpi label="잔여 예산" value={`${won((c.budgetTotal - c.total) / 1e6)}백만`} tone={c.budgetTotal - c.total < 0 ? 'bad' : 'good'} />
          </div>
          <div className="cost-bars">{rows.map((r) => (
            <div key={r.k} className="cost-bar"><b>{r.k}</b><div className="cb-track" title={`예산 ${fmt(r.plan)} · 실적 ${fmt(r.act)}`}><i className={r.act > r.plan ? 'over' : ''} style={{ width: `${Math.min(100, r.act / Math.max(1, r.plan) * 100)}%` }} /></div><em>{Math.round(r.act / Math.max(1, r.plan) * 100)}% · {won(r.act / 1e6)}/{won(r.plan / 1e6)}백만</em><small className="cb-note">{r.note} · 잔여 {won((r.plan - r.act) / 1e6)}백만</small></div>))}</div>
        </div>
      </div></div>
      <div className="cost-lists">
        <div className="content-card"><div className="card-head"><b>재료비 내역</b><span className="muted small">발주확정 {pos.length}건 · {won(c.po)}원</span></div><div className="pad">
          {bySup.length ? bySup.map(([k, v]) => <div key={k} className="sup-line"><span>{k}</span><Bar v={v} max={bySup[0][1]} color="#4fa3a5" /><b>{won(v)}</b></div>) : <div className="muted small">발주확정 건이 없습니다.</div>}
          <table className="mds-tbl mt"><thead><tr><th>발주번호</th><th>공급업체</th><th className="r">금액</th></tr></thead>
            <tbody>{pos.map((x) => <tr key={x.no}><td><Jump to="polist" param={x.no}>{x.no}</Jump></td><td>{x.supplier}</td><td className="r">{fmt(poAmount(x))}</td></tr>)}</tbody></table>
        </div></div>
        <div className="content-card"><div className="card-head"><b>노무비 내역</b><span className="muted small">작업 실적 {labor.length}건 · {c.hours}h</span></div><div className="pad">
          <table className="mds-tbl"><thead><tr><th>일자</th><th>작업자</th><th>공정</th><th>구분</th><th className="r">시간</th><th className="r">노무비</th></tr></thead>
            <tbody>{labor.map((l) => <tr key={l.id}><td>{l.date.slice(5)}</td><td>{l.worker}</td><td>{l.step}</td><td>{l.kind ?? '정규'}</td><td className="r">{l.hours}</td><td className="r">{fmt(logCost(l))}</td></tr>)}
              {PRIOR_LABOR[cur.so.projectNo] ? <tr><td colSpan={5} className="muted">이관 공수 (이전 실적)</td><td className="r">{fmt(PRIOR_LABOR[cur.so.projectNo])}</td></tr> : null}
              {!labor.length && !PRIOR_LABOR[cur.so.projectNo] && <tr><td colSpan={6} className="muted">작업 실적이 없습니다.</td></tr>}</tbody></table>
          <div className="right mt"><span className="link small" onClick={() => go('worklog')}>작업 실적에서 보기 →</span></div>
        </div></div>
        <div className="content-card"><div className="card-head"><b>경비 내역</b><span className="muted small">{exps.length}건 · {won(c.expense)}원</span></div><div className="pad">
          <table className="mds-tbl"><thead><tr><th>일자</th><th>구분</th><th>내용</th><th className="r">금액</th></tr></thead>
            <tbody>{exps.map((e) => <tr key={e.id}><td>{e.date.slice(5)}</td><td>{e.category}</td><td>{e.desc}</td><td className="r">{fmt(e.amount)}</td></tr>)}
              {!exps.length && <tr><td colSpan={4} className="muted">경비 내역이 없습니다.</td></tr>}</tbody></table>
          <div className="right mt"><span className="link small" onClick={() => go('expense', `new:${cur.so.projectNo}`)}>+ 경비 등록</span></div>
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
