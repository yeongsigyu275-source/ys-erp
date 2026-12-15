import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { DESIGNERS, ME, TODAY, dateAdd, fmt } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Field, GuideBanner, Modal, PageHead } from '../plm/ui'
import { PAY_TERMS, STAFF_SALES, quoteAmount, quoteCost, won, type Invoice, type Quote, type QuoteLine, type QuoteStatus } from './model'
import { useOps } from './store'
import { Empty, GridBar, Jump, Kpi, MdList, Progress, num, useChecks, SplitToggle } from './ui'

const blankQuote = (customer: string): Omit<Quote, 'no'> => ({ date: TODAY, customer, title: '', equipment: '', qty: 1, validUntil: dateAdd(TODAY, 30), owner: ME, status: '작성중', note: '', lines: [{ name: '', qty: 1, price: 0, cost: 0 }] })

/** 견적 관리: 작성 → 제출 → 수주확정(프로젝트 자동 생성) / 실주 */
export function QuoteScreen() {
  const { focus, go, toast } = usePlm()
  const { o, saveQuote, setQuoteStatus } = useOps()
  const [tab, setTab] = useState<QuoteStatus | ''>('')
  const [cur, setCur] = useState<string>(o.quotes[0]?.no ?? '')
  const [draft, setDraft] = useState<(Omit<Quote, 'no'> & { no?: string }) | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [lost, setLost] = useState<string | null>(null)
  const [print, setPrint] = useState(false)
  useEffect(() => { if (focus.quote) { setCur(focus.quote); setDraft(null) } }, [focus.quote])
  const list = o.quotes.filter((q) => !tab || q.status === tab)
  const q = o.quotes.find((x) => x.no === cur)
  const set = (patch: Partial<Quote>) => setDraft((d) => (d ? { ...d, ...patch } : d))
  const setLine = (i: number, patch: Partial<QuoteLine>) => draft && set({ lines: draft.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) })
  const save = () => {
    if (!draft) return
    if (!draft.title || draft.lines.some((l) => !l.name)) { toast('견적명과 항목명을 입력하세요.'); return }
    const no = saveQuote(draft)
    setCur(no); setDraft(null); toast(`${no} 견적을 저장했습니다.`)
  }
  const counts = (st: QuoteStatus) => o.quotes.filter((x) => x.status === st).length
  return (
    <div className="screen">
      <PageHead crumb="영업" title="견적 관리" desc="설비 견적을 Unit·항목 단위로 작성하고 예상 원가와 이익률을 함께 봅니다. 제출한 견적을 '수주확정'하면 수주와 프로젝트·Unit이 한 번에 만들어져 설계로 넘어갑니다.">
        <button className="btn primary" onClick={() => setDraft(blankQuote(o.customers[0].name))}><Icon name="plus" />신규 견적</button>
      </PageHead>
      <div className="stat-row compact status-cards">
        {(['작성중', '제출', '수주확정', '실주'] as const).map((k) => <Kpi key={k} label={k === '제출' ? '제출 (결과 대기)' : k} value={counts(k)} tone={k === '제출' ? 'warn' : k === '수주확정' ? 'good' : k === '실주' ? 'bad' : undefined} on={tab === k} onClick={() => setTab(tab === k ? '' : k)} />)}
        <Kpi label="수주율 (건수)" value={`${Math.round(counts('수주확정') / Math.max(1, counts('수주확정') + counts('실주')) * 100)}%`} />
      </div>
      <div className="split md2">
        <SplitToggle name="quote" label="견적 목록" />
        <MdList name="견적목록" rows={list} rowKey={(x) => x.no} cur={cur} onPick={setCur} cols={[
          { h: '견적번호', v: (x) => <b>{x.no}</b> }, { h: '견적일', v: (x) => x.date }, { h: '고객사', v: (x) => x.customer }, { h: '견적명', v: (x) => x.title },
          { h: '금액(원)', r: true, v: (x) => fmt(quoteAmount(x)) }, { h: '담당', v: (x) => x.owner }, { h: '상태', v: (x) => <Badge v={x.status} /> },
        ]} />
        {q ? (
          <div className="content-card scroll">
            <div className="pad">
              <div className="row-end">
                <h2 className="doc-title">{q!.title} <Badge v={q!.status} /></h2>
                <div className="actions">
                  {q && q.status === '작성중' && <button className="btn" onClick={() => setDraft({ ...q })}><Icon name="edit" />수정</button>}
                  {q && q.status === '작성중' && <button className="btn primary" onClick={() => { setQuoteStatus(q.no, '제출'); toast(`${q.no} 견적을 고객사에 제출 처리했습니다.`) }}><Icon name="send" />제출</button>}
                  {q && q.status === '제출' && <><button className="btn" onClick={() => setLost('')}>실주 처리</button><button className="btn primary" onClick={() => setConfirm(true)}><Icon name="check" />수주확정</button></>}
                  {q && q.status === '수주확정' && q.orderNo && <button className="btn" onClick={() => go('salesorder', q.orderNo)}>수주 {q.orderNo} 보기</button>}
                  {q && <button className="btn" onClick={() => setPrint(true)}><Icon name="print" />견적서</button>}
                </div>
              </div>
              <QuoteBody view={q!} editable={false} set={() => {}} setLine={() => {}} draftNo={q?.no} />
            </div>
          </div>
        ) : <div className="content-card"><Empty>견적을 선택하세요.</Empty></div>}
      </div>
      {draft && (
        <Modal wide title={draft.no ? `${draft.no} 견적 수정` : '신규 견적 등록'} onClose={() => setDraft(null)} foot={<><button className="btn" onClick={() => setDraft(null)}>취소</button><button className="btn primary" onClick={save}><Icon name="save" />{draft.no ? '수정 저장' : '등록'}</button></>}>
          <QuoteBody view={draft} editable set={set} setLine={setLine} draftNo={draft.no} />
        </Modal>
      )}
      {confirm && q && <ConfirmOrderModal q={q} onClose={() => setConfirm(false)} />}
      {lost !== null && q && (
        <Modal title={`${q.no} 실주 처리`} onClose={() => setLost(null)} foot={<><button className="btn" onClick={() => setLost(null)}>취소</button><button className="btn primary" disabled={!lost} onClick={() => { setQuoteStatus(q.no, '실주', lost); setLost(null); toast('실주로 처리했습니다.') }}>실주 확정</button></>}>
          <Field label="실주 사유" wide><select value={lost} onChange={(e) => setLost(e.target.value)}><option value="">선택</option>{['가격', '납기', '사양 미충족', '고객 계획 취소', '경쟁사 기존 거래'].map((r) => <option key={r}>{r}</option>)}</select></Field>
        </Modal>
      )}
      {print && q && <QuotePrint q={q} onClose={() => setPrint(false)} />}
    </div>
  )
}

function QuoteBody({ view, editable, set, setLine, draftNo }: { view: Omit<Quote, 'no'>; editable: boolean; set: (p: Partial<Quote>) => void; setLine: (i: number, p: Partial<QuoteLine>) => void; draftNo?: string }) {
  const { o } = useOps()
  const amt = quoteAmount(view)
  const cost = quoteCost(view)
  return (
    <>
              <div className="form-grid mt">
                <Field label="견적번호"><input readOnly value={draftNo ?? '저장 시 부여'} /></Field>
                <Field label="고객사"><select disabled={!editable} value={view.customer} onChange={(e) => set({ customer: e.target.value })}>{o.customers.map((c) => <option key={c.name}>{c.name}</option>)}</select></Field>
                <Field label="견적명" wide><input readOnly={!editable} value={view.title} onChange={(e) => set({ title: e.target.value })} placeholder="예: 리크 테스터 2대" /></Field>
                <Field label="설비명"><input readOnly={!editable} value={view.equipment} onChange={(e) => set({ equipment: e.target.value })} /></Field>
                <Field label="대수"><input readOnly={!editable} type="number" min={1} value={view.qty} onChange={(e) => set({ qty: Math.max(1, Number(e.target.value)) })} /></Field>
                <Field label="견적일"><input readOnly value={view.date} /></Field>
                <Field label="유효기간"><input readOnly={!editable} type="date" value={view.validUntil} onChange={(e) => set({ validUntil: e.target.value })} /></Field>
                <Field label="영업 담당"><select disabled={!editable} value={view.owner} onChange={(e) => set({ owner: e.target.value })}>{STAFF_SALES.map((n) => <option key={n}>{n}</option>)}</select></Field>
                <Field label="비고" wide><input readOnly={!editable} value={view.note} onChange={(e) => set({ note: e.target.value })} /></Field>
              </div>
              {view.status === '실주' && <div className="banner warn mt">실주 사유: {view.lostReason}</div>}
              <div className="section-title">견적 항목</div>
              <table className="tbl nono">
                <thead><tr><th>#</th><th>항목 (Unit·용역)</th><th className="r">수량</th><th className="r">단가</th><th className="r">금액</th><th className="r">예상 원가(단위)</th><th className="r">이익률</th>{editable && <th />}</tr></thead>
                <tbody>{view.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{editable ? <input className="cell-in" style={{ width: '100%' }} value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} /> : l.name}</td>
                    <td className="r">{editable ? <input className="cell-in r" style={{ width: 50 }} value={l.qty} onChange={(e) => setLine(i, { qty: num(e.target.value) })} /> : l.qty}</td>
                    <td className="r">{editable ? <input className="cell-in r" style={{ width: 110 }} value={fmt(l.price)} onChange={(e) => setLine(i, { price: num(e.target.value) })} /> : fmt(l.price)}</td>
                    <td className="r">{fmt(l.qty * l.price)}</td>
                    <td className="r">{editable ? <input className="cell-in r" style={{ width: 110 }} value={fmt(l.cost)} onChange={(e) => setLine(i, { cost: num(e.target.value) })} /> : fmt(l.cost)}</td>
                    <td className="r">{l.price ? Math.round((1 - l.cost / l.price) * 100) : 0}%</td>
                    {editable && <td><button className="icon-btn sm" onClick={() => set({ lines: view.lines.filter((_, k) => k !== i) })}><Icon name="trash" size={14} /></button></td>}
                  </tr>))}</tbody>
                <tfoot><tr><td colSpan={4}>합계 (VAT 별도)</td><td className="r">{fmt(amt)}</td><td className="r">{fmt(cost)}</td><td className="r">{amt ? Math.round((1 - cost / amt) * 100) : 0}%</td>{editable && <td />}</tr></tfoot>
              </table>
              {editable && <button className="btn sm mt" onClick={() => set({ lines: [...view.lines, { name: '', qty: 1, price: 0, cost: 0 }] })}><Icon name="plus" size={14} />항목 추가</button>}
              <div className="stat-row mt"><Kpi label="견적 금액" value={`${won(amt)}원`} /><Kpi label="VAT" value={`${won(amt * 0.1)}원`} /><Kpi label="예상 원가" value={`${won(cost)}원`} /><Kpi label="예상 이익" value={`${won(amt - cost)}원`} tone={amt - cost < 0 ? 'bad' : 'good'} sub={`이익률 ${amt ? Math.round((1 - cost / amt) * 100) : 0}%`} /></div>
    </>
  )
}

function ConfirmOrderModal({ q, onClose }: { q: Quote; onClose: () => void }) {
  const { s, go, toast } = usePlm()
  const { confirmOrder } = useOps()
  const nextNo = String(Math.max(...s.projects.map((p) => Number(p.no))) + 1)
  const [f, setF] = useState({ projectNo: nextNo, name: q.title.replace(/\s*\d+\s*(대|기|식)$/, ''), due: dateAdd(TODAY, 150), pm: DESIGNERS[0] })
  const [units, setUnits] = useState(q.lines.filter((l) => !/설치|시운전|SW/.test(l.name)).map((l, i) => ({ name: l.name.replace(/\s*\(.*\)/, '').split('·')[0].trim().replace(/ Unit$/, '') + ' Unit', designer: DESIGNERS[i % DESIGNERS.length] })))
  const dup = s.projects.some((p) => p.no === f.projectNo)
  const ok = () => {
    const so = confirmOrder({ quoteNo: q.no, ...f, units: units.filter((u) => u.name.trim()) })
    onClose(); toast(`수주 ${so} 등록 완료. 프로젝트 ${f.projectNo} · Unit ${units.length}개 · 실행예산 · 청구 일정이 만들어졌습니다.`)
    go('salesorder', so)
  }
  return (
    <Modal wide title={`수주확정 · ${q.no}`} onClose={onClose} foot={<><button className="btn" onClick={onClose}>취소</button><button className="btn primary" disabled={dup || !f.name} onClick={ok}><Icon name="check" />수주 등록 + 프로젝트 생성</button></>}>
      <GuideBanner id="so-confirm">수주가 등록되면 ① 프로젝트·Unit 생성(설계 BOM 작성 가능) ② 실행예산(견적 원가 기준) ③ 계약금·중도금·잔금 청구 일정 ④ 프로젝트 기본 일정이 자동으로 만들어집니다.</GuideBanner>
      <div className="form-grid mt">
        <Field label="프로젝트번호"><input value={f.projectNo} onChange={(e) => setF({ ...f, projectNo: e.target.value })} /></Field>
        <Field label="프로젝트명" wide><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="납기"><input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
        <Field label="PM"><select value={f.pm} onChange={(e) => setF({ ...f, pm: e.target.value })}>{DESIGNERS.map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field label="계약 금액"><input readOnly value={`${won(quoteAmount(q))}원`} /></Field>
      </div>
      {dup && <div className="err-text">이미 있는 프로젝트번호입니다.</div>}
      <div className="section-title">Unit 구성 (견적 항목에서 자동 제안)</div>
      <table className="tbl"><thead><tr><th>Unit</th><th>Unit명</th><th>설계 담당</th><th /></tr></thead>
        <tbody>{units.map((u, i) => (
          <tr key={i}><td>{f.projectNo}-{String(i + 1).padStart(2, '0')}</td>
            <td><input className="cell-in" value={u.name} onChange={(e) => setUnits(units.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} /></td>
            <td><select className="cell-in" value={u.designer} onChange={(e) => setUnits(units.map((x, k) => (k === i ? { ...x, designer: e.target.value } : x)))}>{DESIGNERS.map((d) => <option key={d}>{d}</option>)}</select></td>
            <td><button className="icon-btn sm" onClick={() => setUnits(units.filter((_, k) => k !== i))}><Icon name="trash" size={14} /></button></td></tr>))}</tbody>
      </table>
      <button className="btn sm mt" onClick={() => setUnits([...units, { name: '', designer: DESIGNERS[0] }])}><Icon name="plus" size={14} />Unit 추가</button>
      <div className="section-title">대금 조건</div>
      <div className="steps">{PAY_TERMS.map((t) => <i key={t.name}>{t.name} {t.rate}% ({won(quoteAmount(q) * t.rate / 100)}원)</i>)}</div>
    </Modal>
  )
}

function QuotePrint({ q, onClose }: { q: Quote; onClose: () => void }) {
  const { o } = useOps()
  const c = o.customers.find((x) => x.name === q.customer)
  const amt = quoteAmount(q)
  return (
    <Modal wide title="견적서 미리보기" onClose={onClose} foot={<><button className="btn" onClick={onClose}>닫기</button><button className="btn primary" onClick={() => window.print()}><Icon name="print" />인쇄</button></>}>
      <div className="paper-doc">
        <h1>견 적 서</h1>
        <div className="pd-head">
          <div><p><b>{q.customer}</b> 귀하</p><p>담당: {c?.manager}</p><p>견적번호: {q.no}</p><p>견적일자: {q.date} · 유효기간 {q.validUntil}</p></div>
          <table className="pd-sup"><tbody><tr><th>상호</th><td>(주)와이에스엔지니어링</td></tr><tr><th>대표</th><td>류영식</td></tr><tr><th>주소</th><td>경기도 화성시 동탄산단 7길 12</td></tr><tr><th>담당</th><td>{q.owner}</td></tr></tbody></table>
        </div>
        <p className="pd-total">합계 금액: 일금 {won(amt * 1.1)}원정 (VAT 포함)</p>
        <table className="tbl nono"><thead><tr><th>No</th><th>품명</th><th className="r">수량</th><th className="r">단가</th><th className="r">금액</th></tr></thead>
          <tbody>{q.lines.map((l, i) => <tr key={i}><td>{i + 1}</td><td>{l.name}</td><td className="r">{l.qty}</td><td className="r">{fmt(l.price)}</td><td className="r">{fmt(l.qty * l.price)}</td></tr>)}</tbody>
          <tfoot><tr><td colSpan={4}>공급가액</td><td className="r">{fmt(amt)}</td></tr><tr><td colSpan={4}>부가세</td><td className="r">{fmt(amt * 0.1)}</td></tr><tr><td colSpan={4}>합계</td><td className="r">{fmt(amt * 1.1)}</td></tr></tfoot>
        </table>
        <p className="muted small mt">대금 조건: 계약금 30% / 중도금 40% (FAT 전) / 잔금 30% (고객 인수 후) · 납기: 발주 후 협의 · 설치·시운전 포함</p>
      </div>
    </Modal>
  )
}

/** 수주 관리 */
export function SalesOrderScreen() {
  const { s, focus, go } = usePlm()
  const { o } = useOps()
  const [cur, setCur] = useState(o.orders[0]?.no)
  useEffect(() => { if (focus.salesorder) setCur(focus.salesorder) }, [focus.salesorder])
  const so = o.orders.find((x) => x.no === cur)
  const p = s.projects.find((x) => x.no === so?.projectNo)
  const inv = o.invoices.filter((x) => x.projectNo === so?.projectNo)
  const backlog = o.orders.filter((x) => x.status === '진행중').reduce((a, x) => a + x.amount, 0)
  const chk = useChecks(o.orders.map((x) => x.no))
  return (
    <div className="screen">
      <PageHead crumb="영업" title="수주 관리" desc="확정된 수주와 연결된 프로젝트, 진행 단계, 대금 청구 현황입니다. 신규 수주는 견적 관리에서 '수주확정'으로 등록합니다.">
        <button className="btn primary" onClick={() => go('quote')}><Icon name="plus" />견적에서 수주 등록</button>
      </PageHead>
      <div className="stat-row compact"><Kpi label="진행 수주" value={o.orders.filter((x) => x.status === '진행중').length} /><Kpi label="수주 잔고" value={`${won(backlog / 1e6)}백만원`} /><Kpi label="올해 수주 총액" value={`${won(o.orders.reduce((a, x) => a + x.amount, 0) / 1e6)}백만원`} /></div>
      <div className="md2v">
      <div className="md-list">
      <GridBar name="수주목록" total={o.orders.length} picked={chk.picked.length} />
        <div className="content-card"><div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>{chk.head}<th>수주번호</th><th>수주일</th><th>고객사</th><th>프로젝트</th><th>설비</th><th className="r">대수</th><th className="r">수주금액</th><th>납기</th><th>PM</th><th className="c">진행 단계</th><th className="r">수금률</th><th className="c">상태</th></tr></thead>
            <tbody>{o.orders.map((x) => {
              const pj = s.projects.find((y) => y.no === x.projectNo)
              const got = o.invoices.filter((i) => i.projectNo === x.projectNo && i.status === '수금완료').reduce((a, i) => a + i.amount, 0)
              return (
                <tr key={x.no} className={`click ${x.no === cur ? 'sel' : ''} ${chk.has(x.no) ? 'checked' : ''}`} onClick={() => setCur(x.no)}>
                  {chk.cell(x.no)}<td><Jump to="salesorder" param={x.no}>{x.no}</Jump></td><td>{x.date}</td><td>{x.customer}</td><td><Jump to="schedule" param={x.projectNo}>{x.projectNo} {x.title}</Jump></td><td>{x.equipment}</td><td className="r">{x.qty}</td><td className="r">{fmt(x.amount)}</td><td>{x.due}</td><td>{x.pm}</td>
                  <td className="c">{pj && <Badge v={pj.status} />}</td><td className="r">{Math.round(got / x.amount * 100)}%</td><td className="c"><Badge v={x.status} /></td>
                </tr>)
            })}</tbody>
            <tfoot><tr><td /><td colSpan={2} className="c">합계</td><td colSpan={3} /><td className="r">{o.orders.reduce((a, x) => a + x.qty, 0)}</td><td className="r">{fmt(o.orders.reduce((a, x) => a + x.amount, 0))}</td><td colSpan={5} className="r">{o.orders.length}건</td></tr></tfoot>
          </table>
        </div></div>
      </div>
      {so && p ? (
        <aside className="md-side">
          <div className="mds-head"><div><span>수주</span><b>{so.no}</b></div><Badge v={so.status} /></div>
          <div className="mds-title">{so.title}</div>
          <div className="mds-kv">
            <div><span>고객사</span>{so.customer}</div><div><span>프로젝트</span><Jump to="schedule" param={p.no}>{p.no} {p.name}</Jump></div>
            <div><span>수주일</span>{so.date}</div><div><span>납기</span>{so.due}</div>
            <div><span>PM</span>{so.pm}</div><div><span>진행 단계</span><Badge v={p.status} /></div>
          </div>
          <div className="mds-amt"><div><span>수주금액</span><b>{won(so.amount)}원</b></div><div><span>수금</span><b>{won(inv.filter((i) => i.status === '수금완료').reduce((a, i) => a + i.amount, 0))}원</b></div><div><span>미수</span><b className="warn">{won(inv.filter((i) => i.status === '발행').reduce((a, i) => a + i.amount, 0))}원</b></div></div>
          <div className="mds-sec">청구 일정</div>
          <div className="mds-steps">{inv.map((i) => <div key={i.no} className={`st-${i.status}`}><i /><span><b>{i.milestone}</b> {i.rate ? `${i.rate}%` : ''} · {won(i.amount)}원</span><em>{i.status === '수금완료' ? `수금 ${i.collectedAt}` : i.status === '발행' ? `발행 ${i.issueDate}` : `예정 ${i.plannedDate}`}</em></div>)}</div>
          <div className="mds-sec">이력</div>
          <div className="mds-log">
            {o.quotes.find((q) => q.no === so.quoteNo) && <div>{o.quotes.find((q) => q.no === so.quoteNo)!.date} 견적 {so.quoteNo} 작성</div>}
            <div>{so.date} 수주 확정 · 프로젝트 {p.no} 생성</div>
            {inv.filter((i) => i.issueDate).map((i) => <div key={i.no}>{i.issueDate} {i.milestone} 계산서 발행</div>)}
            {inv.filter((i) => i.collectedAt).map((i) => <div key={i.no + 'c'}>{i.collectedAt} {i.milestone} 수금</div>)}
          </div>
          <div className="mds-actions">
            {so.quoteNo && <button className="btn sm" onClick={() => go('quote', so.quoteNo)}>견적 {so.quoteNo}</button>}
            <button className="btn sm" onClick={() => go('bom', `${p.no}-01`)}>설계 BOM</button>
            <button className="btn sm" onClick={() => go('cost', p.no)}>원가</button>
            <button className="btn sm primary" onClick={() => go('billing', p.no)}>매출·수금</button>
          </div>
        </aside>
      ) : <aside className="md-side"><Empty>수주를 선택하세요.</Empty></aside>}
      </div>
    </div>
  )
}

/** 매출·수금: 계약금/중도금/잔금 세금계산서 발행과 수금 */
export function BillingScreen() {
  const { focus, toast } = usePlm()
  const { o, issueInvoice, collect } = useOps()
  const [pj, setPj] = useState(focus.billing ?? '')
  const [st, setSt] = useState<Invoice['status'] | ''>('')
  const [cur, setCur] = useState<string>()
  useEffect(() => { if (focus.billing) setPj(focus.billing) }, [focus.billing])
  const rows = o.invoices.filter((i) => (!pj || i.projectNo === pj) && (!st || i.status === st)).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))
  const sum = (f: (i: Invoice) => boolean) => o.invoices.filter((i) => (!pj || i.projectNo === pj) && f(i)).reduce((a, i) => a + i.amount, 0)
  const due = o.invoices.filter((i) => i.status === '청구예정' && i.plannedDate <= TODAY)
  const chk = useChecks(rows.map((i) => i.no))
  const pickedInv = o.invoices.filter((i) => chk.picked.includes(i.no))
  const bulk = (st: Invoice['status']) => {
    const list = pickedInv.filter((i) => i.status === st)
    if (!list.length) { toast(st === '청구예정' ? '선택한 건 중 청구예정 건이 없습니다.' : '선택한 건 중 발행 건이 없습니다.'); return }
    list.forEach((i) => (st === '청구예정' ? issueInvoice(i.no) : collect(i.no)))
    chk.clear(); toast(`${list.length}건을 ${st === '청구예정' ? '계산서 발행' : '수금 등록'} 처리했습니다.`)
  }
  return (
    <div className="screen">
      <PageHead crumb="영업" title="매출·수금" desc="수주 시 만들어진 계약금·중도금·잔금 청구 일정입니다. 세금계산서를 발행하면 매출로, 입금을 확인하면 수금으로 잡힙니다. 고객 인수가 끝나면 잔금 청구일이 당일로 당겨집니다." />
      <div className="search-panel">
        <div className="search-fields">
          <Field label="프로젝트"><select value={pj} onChange={(e) => setPj(e.target.value)}><option value="">전체</option>{o.orders.map((x) => <option key={x.projectNo} value={x.projectNo}>{x.projectNo} {x.title}</option>)}</select></Field>
          <Field label="상태"><select value={st} onChange={(e) => setSt(e.target.value as Invoice['status'] | '')}><option value="">전체</option><option>청구예정</option><option>발행</option><option>수금완료</option></select></Field>
        </div>
        <div className="stat-row compact status-cards">
          <Kpi label="청구 예정" value={`${won(sum((i) => i.status === '청구예정') / 1e6)}백만`} on={st === '청구예정'} onClick={() => setSt(st === '청구예정' ? '' : '청구예정')} />
          <Kpi label="미수금 (발행 후 미입금)" value={`${won(sum((i) => i.status === '발행') / 1e6)}백만`} tone="warn" on={st === '발행'} onClick={() => setSt(st === '발행' ? '' : '발행')} />
          <Kpi label="수금 완료" value={`${won(sum((i) => i.status === '수금완료') / 1e6)}백만`} tone="good" on={st === '수금완료'} onClick={() => setSt(st === '수금완료' ? '' : '수금완료')} />
        </div>
      </div>
      {due.length > 0 && <div className="banner warn">청구일이 지난 미발행 건이 {due.length}건 있습니다: {due.map((i) => `${i.projectNo} ${i.milestone}`).join(', ')}</div>}
      <div className="md2v">
      <div className="md-list">
      <GridBar name="매출수금" total={rows.length} picked={chk.picked.length}>
        <button className="btn" disabled={!pickedInv.some((i) => i.status === '청구예정')} onClick={() => bulk('청구예정')}>선택 계산서 발행</button>
        <button className="btn" disabled={!pickedInv.some((i) => i.status === '발행')} onClick={() => bulk('발행')}>선택 수금 등록</button>
      </GridBar>
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>청구번호</th><th>프로젝트</th><th>고객사</th><th>구분</th><th className="r">비율</th><th className="r">공급가액</th><th className="r">부가세</th><th>청구 예정일</th><th>발행일</th><th>수금일</th><th className="c">상태</th><th /></tr></thead>
          <tbody>{rows.map((i) => (
            <tr key={i.no} onClick={() => setCur(i.no)} className={`click ${i.no === cur ? 'sel' : ''} ${i.status === '청구예정' && i.plannedDate <= TODAY ? 'blocked' : ''} ${chk.has(i.no) ? 'checked' : ''}`}>
              {chk.cell(i.no)}<td>{i.no}</td><td>{i.projectNo}</td><td>{i.customer}</td><td>{i.milestone}</td><td className="r">{i.rate ? `${i.rate}%` : '-'}</td><td className="r">{fmt(i.amount)}</td><td className="r">{fmt(i.amount * 0.1)}</td><td>{i.plannedDate}</td><td>{i.issueDate ?? ''}</td><td>{i.collectedAt ?? ''}</td>
              <td className="c"><Badge v={i.status} /></td>
              <td onClick={(e) => e.stopPropagation()}>{i.status === '청구예정' && <button className="btn sm" onClick={() => { issueInvoice(i.no); toast(`${i.no} 전자세금계산서를 발행했습니다 (공급가 ${won(i.amount)}원).`) }}>계산서 발행</button>}
                {i.status === '발행' && <button className="btn sm primary" onClick={() => { collect(i.no); toast(`${i.no} 수금 ${won(i.amount * 1.1)}원을 등록했습니다.`) }}>수금 등록</button>}</td>
            </tr>))}</tbody>
          <tfoot><tr><td /><td colSpan={5} className="c">합계</td><td className="r">{fmt(rows.reduce((a, i) => a + i.amount, 0))}</td><td className="r">{fmt(rows.reduce((a, i) => a + i.amount * 0.1, 0))}</td><td colSpan={5} className="r">{rows.length}건</td></tr></tfoot>
        </table>
      </div></div>
      </div>
      <BillSide no={cur ?? rows[0]?.no} />
      </div>
    </div>
  )
}

/** 매출·수금 상세 패널 (2안): 선택한 청구 건의 프로젝트 금액·청구 일정·이력 */
function BillSide({ no }: { no?: string }) {
  const { go } = usePlm()
  const { o } = useOps()
  const i = o.invoices.find((x) => x.no === no)
  if (!i) return <aside className="md-side"><Empty>청구 건을 선택하세요.</Empty></aside>
  const so = o.orders.find((x) => x.projectNo === i.projectNo)
  const all = o.invoices.filter((x) => x.projectNo === i.projectNo)
  const got = all.filter((x) => x.status === '수금완료').reduce((a, x) => a + x.amount, 0)
  const total = so?.amount ?? all.reduce((a, x) => a + x.amount, 0)
  return (
    <aside className="md-side">
      <div className="mds-head"><div><span>청구</span><b>{i.no}</b></div><Badge v={i.status} /></div>
      <div className="mds-title">{i.projectNo} {so?.title} · {i.milestone}</div>
      <div className="mds-amt"><div><span>공급가액</span><b>{won(i.amount)}원</b></div><div><span>부가세</span><b>{won(i.amount * 0.1)}원</b></div><div><span>합계</span><b>{won(i.amount * 1.1)}원</b></div></div>
      <div className="mds-kv">
        <div><span>고객사</span>{i.customer}</div><div><span>청구 비율</span>{i.rate ? `${i.rate}%` : '-'}</div>
        <div><span>청구 예정일</span>{i.plannedDate}</div><div><span>발행일</span>{i.issueDate ?? '-'}</div>
      </div>
      <div className="mds-sec">프로젝트 수금률 <em>{won(got)} / {won(total)}원</em></div>
      <Progress v={Math.round(got / Math.max(1, total) * 100)} w={300} />
      <div className="mds-sec">청구 일정</div>
      <div className="mds-steps">{all.map((x) => <div key={x.no} className={`st-${x.status} ${x.no === i.no ? 'cur' : ''}`}><i /><span><b>{x.milestone}</b> {x.rate ? `${x.rate}%` : ''} · {won(x.amount)}원</span><em>{x.status === '수금완료' ? `수금 ${x.collectedAt}` : x.status === '발행' ? `발행 ${x.issueDate}` : `예정 ${x.plannedDate}`}</em></div>)}</div>
      <div className="mds-actions">{so && <button className="btn sm" onClick={() => go('salesorder', so.no)}>수주 {so.no}</button>}<button className="btn sm" onClick={() => go('cost', i.projectNo)}>원가</button></div>
    </aside>
  )
}
