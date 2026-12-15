import { CaseViews } from '../ops/views'
import { GridBar, SplitToggle } from '../ops/ui'
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../Icon'
import { ME, fmt, unitQty, type Eco, type EcoItem, type EcoPolicy } from './model'
import { LINES, LinePicker } from './BomEditor'
import { usePlm } from './store'
import { Badge, DrawIcons, Field, Modal, PageHead } from './ui'
import { AttachCell, AttachCount, AttachPanel } from '../attach/ui'
import { useAttach } from '../attach/store'

const REASONS = ['설계 오류', '고객 요청', '원가 절감', '제작 불가', '품질 개선', '부품 단종']

/** ECR: 누구나 올리는 변경 요청 */
export function EcrScreen() {
  const { s, focus, addEcr, setEcr, addEco, go, toast } = usePlm()
  const { rebind, discard } = useAttach()
  const [show, setShow] = useState(false)
  const [st, setSt] = useState('')
  useEffect(() => { if (focus.ecr) setShow(true) }, [focus.ecr])
  const [pre] = useState(() => focus.ecr?.split('-'))
  const [form, setForm] = useState({ projectNo: pre?.[0] ?? '1248', unitCode: pre?.[1] ?? '01', partNo: '', reason: REASONS[0], content: '', requester: ME, dept: '설계팀' })
  const parts = s.bom.filter((l) => l.projectNo === form.projectNo && l.unitCode === form.unitCode)
  const rows = s.ecrs.filter((e) => !st || e.status === st)
  const toEco = (no: string) => {
    const e = s.ecrs.find((x) => x.no === no)!
    const l = s.bom.find((x) => x.partNo === e.partNo && x.projectNo === e.projectNo)
    const eco = addEco({ ecrNos: [no], title: `${e.content.slice(0, 30)}`, projectNo: e.projectNo, unitCode: e.unitCode, author: ME, reason: e.reason, applyPoint: '즉시', items: l ? [{ partNo: l.partNo, name: l.name, change: '수정', before: '', after: '', newRev: l.rev === '-' ? '-' : String.fromCharCode(l.rev.charCodeAt(0) + 1), policy: '구매BOM 자동 반영' }] : [] })
    toast(`${no}를 ${eco}로 전환했습니다.`); go('eco', eco)
  }
  return (
    <div className="screen">
      <PageHead crumb="설계·개발 › 설계변경" title="ECR 변경 요청" desc="설계·구매·생산·고객 누구나 '무엇을 왜 바꿔야 하는지'를 올립니다. 설계가 검토해 ECO(변경 지시)로 전환합니다.">
        <button className="btn primary" onClick={() => setShow(true)}><Icon name="plus" />ECR 작성</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields">
        <Field label="상태"><select value={st} onChange={(e) => setSt(e.target.value)}><option value="">전체</option>{['접수', '검토중', 'ECO전환', '반려'].map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div></div>
      <CaseViews name="ecr" listOnOpen statuses={['접수', '검토중', 'ECO전환', '반려']} items={rows.map((e) => ({ id: e.no, title: e.content, sub: `${e.projectNo}-${e.unitCode} ${e.partNo}`, meta: e.reason, status: e.status, start: e.date, owner: e.requester }))}>
      <GridBar name="ECR" />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>ECR 번호</th><th>요청일</th><th>요청자</th><th>부서</th><th>프로젝트-Unit</th><th>품번</th><th>사유</th><th>요청 내용</th><th className="c">첨부</th><th className="c">상태</th><th /></tr></thead>
          <tbody>{rows.map((e) => (
            <tr key={e.no}>
              <td><b>{e.no}</b></td><td>{e.date}</td><td>{e.requester}</td><td>{e.dept}</td><td>{e.projectNo}-{e.unitCode}</td><td>{e.partNo}</td><td>{e.reason}</td><td className="wrap">{e.content}</td><AttachCell entity="ecr" refId={e.no} />
              <td className="c"><Badge v={e.status} /></td>
              <td className="nowrap">{(e.status === '접수' || e.status === '검토중') && <>
                <button className="btn sm primary" onClick={() => toEco(e.no)}>ECO 전환</button>{' '}
                {e.status === '접수' && <button className="btn sm" onClick={() => setEcr(e.no, { status: '검토중' })}>검토</button>}{' '}
                <button className="btn sm" onClick={() => setEcr(e.no, { status: '반려' })}>반려</button></>}
                {e.status === 'ECO전환' && (() => { const eco = s.ecos.find((x) => x.ecrNos.includes(e.no)); return eco ? <a className="link" onClick={() => go('eco', eco.no)}>{eco.no}</a> : null })()}
              </td>
            </tr>))}</tbody>
        </table>
      </div></div>
      </CaseViews>
      {show && (
        <Modal title="ECR 변경 요청 작성" onClose={() => { discard('ecr', 'new'); setShow(false) }} foot={<><button className="btn" onClick={() => { discard('ecr', 'new'); setShow(false) }}>취소</button><button className="btn primary" disabled={!form.content} onClick={() => { const no = addEcr(form); rebind('ecr', 'new', no); setShow(false); toast('ECR을 등록했습니다. 설계 담당자에게 알림이 갑니다.') }}>등록</button></>}>
          <div className="form-grid">
            <Field label="프로젝트"><select value={form.projectNo} onChange={(e) => setForm({ ...form, projectNo: e.target.value, unitCode: '01', partNo: '' })}>{s.projects.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name}</option>)}</select></Field>
            <Field label="Unit"><select value={form.unitCode} onChange={(e) => setForm({ ...form, unitCode: e.target.value, partNo: '' })}>{s.units.filter((u) => u.projectNo === form.projectNo).map((u) => <option key={u.code} value={u.code}>{u.code} {u.name}</option>)}</select></Field>
            <Field label="대상 품번"><select value={form.partNo} onChange={(e) => setForm({ ...form, partNo: e.target.value })}><option value="">선택</option>{parts.map((l) => <option key={l.id} value={l.partNo}>{l.partNo} {l.name}</option>)}</select></Field>
            <Field label="사유"><select value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
            <Field label="요청자"><input value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })} /></Field>
            <Field label="부서"><select value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })}>{['설계팀', '구매팀', '생산팀', '품질팀', '영업팀', '고객'].map((d) => <option key={d}>{d}</option>)}</select></Field>
          </div>
          <div className="form-label">요청 내용</div>
          <textarea className="ta" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="무엇을 왜 바꿔야 하는지 적어 주세요." />
          <AttachPanel entity="ecr" refId="new" title="문제 사진·도면 마크업" hint="현장 사진이나 도면에 표시한 마크업(PDF·이미지)을 끌어다 놓으면 ECR과 함께 저장됩니다." />
        </Modal>
      )}
    </div>
  )
}

const POLICIES: EcoPolicy[] = ['구매BOM 자동 반영', '발주 변경 요청', '발주 취소 요청', '재작업', '타 프로젝트 전용', '폐기', '해당 없음']

/** ECO: 변경 지시 + 영향 분석 + 결재 */
export function EcoScreen() {
  const { s, focus, setEco, submit, go, toast, openViewer } = usePlm()
  const [cur, setCur] = useState(s.ecos.find((e) => e.status === '작성중')?.no ?? s.ecos[0]?.no)
  useEffect(() => { if (focus.eco) setCur(focus.eco) }, [focus.eco])
  const eco = s.ecos.find((e) => e.no === cur)
  const [showSubmit, setShowSubmit] = useState(false)
  const [line, setLine] = useState<keyof typeof LINES>('팀장')
  const edit = eco?.status === '작성중' || eco?.status === '반려'
  const set = (patch: Partial<Eco>) => eco && setEco(eco.no, patch)
  const setItem = (i: number, patch: Partial<EcoItem>) => eco && set({ items: eco.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })
  const unitParts = eco ? s.bom.filter((l) => l.projectNo === eco.projectNo && l.unitCode === eco.unitCode) : []
  const [addPn, setAddPn] = useState('')

  // 영향 분석: 같은 품번이 쓰인 모든 프로젝트·Unit, 발주 상태, 재고
  const impact = useMemo(() => {
    if (!eco) return []
    return eco.items.flatMap((it) => s.bom.filter((l) => l.partNo === it.partNo).map((l) => {
      const p = s.projects.find((x) => x.no === l.projectNo)!
      const lines = s.bom.filter((x) => x.projectNo === l.projectNo && x.unitCode === l.unitCode)
      const need = unitQty(l, lines) * p.qty
      const pos = s.orders.filter((o) => o.projectNo === l.projectNo && o.status !== '취소' && o.status !== '반려' && o.lines.some((x) => x.partNo === l.partNo && x.unitCode === l.unitCode))
      const ordered = pos.reduce((a, o) => a + o.lines.filter((x) => x.partNo === l.partNo && x.unitCode === l.unitCode).reduce((b, x) => b + x.qty, 0), 0)
      const confirmed = pos.filter((o) => o.status === '발주확정')
      const st = !ordered ? '미발주' : confirmed.length ? '발주확정(입고 전)' : '발주 결재중'
      const suggest: EcoPolicy = !ordered ? '구매BOM 자동 반영' : confirmed.length ? '발주 변경 요청' : '발주 취소 요청'
      return { it, l, p, need, ordered, st, suggest, pos, stock: s.stock[l.partNo] ?? 0 }
    }))
  }, [eco, s])

  if (!eco) return <div className="screen"><div className="empty">ECO가 없습니다.</div></div>
  return (
    <div className="screen">
      <PageHead crumb="설계·개발 › 설계변경" title="ECO 변경 지시" desc="ECR을 받아 대상 품목·변경 내용·적용 시점을 정하고, 영향 분석(사용처·발주·재고)을 보고 처리 방침을 확정해 결재받습니다. 승인되면 BOM 버전과 도면 리비전이 올라가고 ECN이 자동 발송됩니다.">
        {edit && <button className="btn primary" disabled={!eco.items.length} onClick={() => setShowSubmit(true)}><Icon name="send" />결재 상신</button>}
      </PageHead>
      <CaseViews name="eco" listOnOpen statuses={['요청', '검토', '승인', '적용', '반려']} items={[
        ...s.ecrs.filter((r) => r.status === '접수' || r.status === '검토중').map((r) => ({ id: r.no, title: r.content, sub: `${r.projectNo}-${r.unitCode} · ${r.partNo}`, meta: `ECR · ${r.reason}`, status: r.status === '접수' ? '요청' : '검토', start: r.date, owner: r.requester, onOpen: () => go('ecr', r.no) })),
        ...s.ecos.map((x) => ({ id: x.no, title: x.title, sub: `${x.projectNo}-${x.unitCode} · 품목 ${x.items.length}건`, meta: `ECO · ${x.applyPoint}`, status: x.status === '작성중' ? '검토' : x.status === '결재중' ? '승인' : x.status === '승인' ? '적용' : '반려', start: x.date, owner: x.author, onOpen: () => setCur(x.no) })),
      ]}>
      <div className="split">
        <SplitToggle name="eco" label="ECO 목록" />
        <div className="list-panel">
          {s.ecos.map((e) => (
            <div key={e.no} className={`list-item ${e.no === cur ? 'on' : ''}`} onClick={() => setCur(e.no)}>
              <div className="li-top"><b>{e.no}<AttachCount entity="eco" refId={e.no} /></b><Badge v={e.status} /></div>
              <div className="li-title">{e.title}</div>
              <div className="muted small">{e.projectNo}-{e.unitCode} · {e.author} · {e.date}</div>
            </div>
          ))}
        </div>
        <div className="content-card scroll">
          <div className="card-head"><b>{eco.no}</b><Badge v={eco.status} />{eco.approvalNo && <a className="link" onClick={() => go('approval', eco.approvalNo)}>결재 {eco.approvalNo}</a>}{eco.ecrNos.length > 0 && <span className="muted">근거 {eco.ecrNos.join(', ')}</span>}
            {eco.status === '승인' && <><span className="grow" /><button className="btn sm" onClick={() => go('compare', `${eco.projectNo}-${eco.unitCode}`)}>BOM 비교</button><button className="btn sm" onClick={() => go('ecn')}>ECN 보기</button></>}</div>
          <div className="pad">
            <div className="form-grid">
              <Field label="제목" wide><input value={eco.title} readOnly={!edit} onChange={(e) => set({ title: e.target.value })} /></Field>
              <Field label="프로젝트-Unit"><input readOnly value={`${eco.projectNo}-${eco.unitCode} ${s.units.find((u) => u.projectNo === eco.projectNo && u.code === eco.unitCode)?.name}`} /></Field>
              <Field label="사유"><select disabled={!edit} value={eco.reason} onChange={(e) => set({ reason: e.target.value })}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
              <Field label="적용 시점"><select disabled={!edit} value={eco.applyPoint} onChange={(e) => set({ applyPoint: e.target.value as Eco['applyPoint'] })}>{['즉시', '다음 호기부터', '재고 소진 후'].map((r) => <option key={r}>{r}</option>)}</select></Field>
            </div>
            <div className="section-title">대상 품목 (BOM 레드라인)</div>
            <table className="tbl">
              <thead><tr><th>품번</th><th>도면</th><th>품명</th><th className="c">구분</th><th>변경 전</th><th>변경 후</th><th className="c">새 REV</th>{edit && <th />}</tr></thead>
              <tbody>
                {eco.items.map((it, i) => (
                  <tr key={it.partNo} className={`redline ${it.change}`}>
                    <td><a className="link" onClick={() => openViewer(it.partNo)}>{it.partNo}</a></td><td><DrawIcons partNo={it.partNo} /></td><td>{it.name}</td>
                    <td className="c"><select disabled={!edit} value={it.change} onChange={(e) => setItem(i, { change: e.target.value as EcoItem['change'] })}>{['수정', '추가', '삭제'].map((x) => <option key={x}>{x}</option>)}</select></td>
                    <td><input className="cell-in" readOnly={!edit} value={it.before} onChange={(e) => setItem(i, { before: e.target.value })} placeholder="예: 두께 t10" /></td>
                    <td><input className="cell-in" readOnly={!edit} value={it.after} onChange={(e) => setItem(i, { after: e.target.value })} placeholder="예: 두께 t12" /></td>
                    <td className="c"><input className="cell-in c" style={{ width: 44 }} readOnly={!edit} value={it.newRev} onChange={(e) => setItem(i, { newRev: e.target.value.toUpperCase() })} /></td>
                    {edit && <td><button className="icon-btn sm" onClick={() => set({ items: eco.items.filter((_, j) => j !== i) })}><Icon name="x" size={13} /></button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {edit && (
              <div className="add-row">
                <select value={addPn} onChange={(e) => setAddPn(e.target.value)}><option value="">대상 품목 추가…</option>{unitParts.filter((l) => !eco.items.some((i) => i.partNo === l.partNo)).map((l) => <option key={l.id} value={l.partNo}>{l.partNo} {l.name}</option>)}</select>
                <button className="btn sm" disabled={!addPn} onClick={() => { const l = unitParts.find((x) => x.partNo === addPn)!; set({ items: [...eco.items, { partNo: l.partNo, name: l.name, change: '수정', before: '', after: '', newRev: l.rev === '-' ? '-' : String.fromCharCode(l.rev.charCodeAt(0) + 1), policy: '구매BOM 자동 반영' }] }); setAddPn('') }}>추가</button>
              </div>
            )}
            <div className="section-title">영향 분석 <span className="muted small">(자동 · 역전개 + 발주·재고 상태)</span></div>
            <table className="tbl">
              <thead><tr><th>품번</th><th>프로젝트</th><th>Unit</th><th className="r">총 소요</th><th className="r">발주 수량</th><th className="r">재고</th><th className="c">상태</th><th>관련 발주서</th><th>처리 방침</th></tr></thead>
              <tbody>
                {!impact.length && <tr><td colSpan={9} className="empty">대상 품목을 추가하면 영향 분석이 표시됩니다.</td></tr>}
                {impact.map((r, i) => (
                  <tr key={i}>
                    <td>{r.l.partNo}</td><td>{r.p.no} {r.p.name}</td><td>{r.l.unitCode}</td><td className="r">{r.need}</td><td className="r">{r.ordered}</td><td className="r">{r.stock}</td>
                    <td className="c"><Badge v={r.st} t={r.st === '미발주' ? 'gray' : r.st.startsWith('발주확정') ? 'red' : 'amber'} /></td>
                    <td>{r.pos.map((o) => <div key={o.no}><a className="link" onClick={() => go('polist', o.no)}>{o.no}</a> <span className="muted small">{o.supplier}</span></div>)}</td>
                    <td>{r.l.projectNo === eco.projectNo ? (
                      <select disabled={!edit} value={eco.items.find((x) => x.partNo === r.l.partNo)?.policy} onChange={(e) => setItem(eco.items.findIndex((x) => x.partNo === r.l.partNo), { policy: e.target.value as EcoPolicy })}>{POLICIES.map((p) => <option key={p}>{p}{p === r.suggest ? ' (권장)' : ''}</option>)}</select>
                    ) : <span className="muted small">다른 프로젝트 · 별도 ECO 필요</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="hint">승인 시 자동 처리: BOM V{(s.units.find((u) => u.projectNo === eco.projectNo && u.code === eco.unitCode)?.version ?? 0) + 1} 배포 · 품목 REV 갱신(이전 도면은 구판) · 구매 BOM과 발주 대기열에 "설변" 표시 · 관련 발주서에 설변 배지 · ECN 발송(구매·생산·품질·관련 협력사)</div>
            <AttachPanel entity="eco" refId={eco.no} title="도면 마크업·영향 검토 자료" />
          </div>
        </div>
      </div>
      </CaseViews>
      {showSubmit && (
        <Modal title={`${eco.no} 결재 상신`} onClose={() => setShowSubmit(false)} foot={<><button className="btn" onClick={() => setShowSubmit(false)}>취소</button><button className="btn primary" onClick={() => { const no = submit({ kind: 'ECO', title: `[${eco.projectNo}-${eco.unitCode}] ${eco.no} ${eco.title}`, refs: [eco.no], line: LINES[line] }); setShowSubmit(false); toast(`ECO 결재 ${no}를 상신했습니다.`) }}>상신</button></>}>
          <p>대상 품목 {eco.items.length}건, 영향 받는 발주서 {new Set(impact.flatMap((r) => r.pos.map((o) => o.no))).size}건 (금액 {fmt(impact.flatMap((r) => r.pos).reduce((a, o) => a + o.lines.reduce((b, l) => b + l.qty * l.price, 0), 0))}원)</p>
          <div className="form-label">결재선</div>
          <LinePicker value={line} onChange={setLine} />
        </Modal>
      )}
    </div>
  )
}

/** ECN: 변경 통보와 수신 확인 */
export function EcnScreen() {
  const { s, confirmEcn, go } = usePlm()
  return (
    <div className="screen">
      <PageHead crumb="설계·개발 › 설계변경" title="ECN 변경 통보" desc="ECO가 승인되면 자동으로 만들어져 구매·생산·품질과 관련 협력사에 발송됩니다. 수신처별로 확인 여부를 추적합니다." />
      <div className="content-card scroll"><div className="pad">
        {s.ecns.map((n) => {
          const done = n.recipients.filter((r) => r.state === '확인').length
          return (
            <div key={n.no} className="ecn-card">
              <div className="card-head"><b>{n.no}</b><a className="link" onClick={() => go('eco', n.ecoNo)}>{n.ecoNo}</a><span>{n.title}</span><span className="grow" /><span className="muted">{n.date}</span><Badge v={`수신 확인 ${done}/${n.recipients.length}`} t={done === n.recipients.length ? 'green' : 'amber'} /></div>
              <div className="recips">
                {n.recipients.map((r) => (
                  <div key={r.target} className={`recip ${r.state === '확인' ? 'ok' : ''}`}>
                    <div><b>{r.target}</b> <span className="muted small">{r.kind}{r.kind === '협력사' && ' · 변경 도면 PDF 메일'}</span></div>
                    {r.state === '확인' ? <span className="muted small">✓ {r.at}</span> : <button className="btn sm" onClick={() => confirmEcn(n.no, r.target)}>수신 확인</button>}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div></div>
    </div>
  )
}

/** 설계변경 현황 */
export function ChangeStatus() {
  const { s, go } = usePlm()
  return (
    <div className="screen">
      <PageHead crumb="설계·개발 › 설계변경" title="설계변경 현황" desc="프로젝트·Unit별 ECR·ECO 건수와 미처리 항목을 한눈에 봅니다." />
      <GridBar name="설계변경 현황" />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>프로젝트</th><th>Unit</th><th className="r">ECR</th><th className="r">미처리 ECR</th><th className="r">ECO</th><th className="r">결재중 ECO</th><th className="r">BOM 버전</th><th className="r">설변 줄</th></tr></thead>
          <tbody>{s.units.map((u) => {
            const ecr = s.ecrs.filter((e) => e.projectNo === u.projectNo && e.unitCode === u.code)
            const eco = s.ecos.filter((e) => e.projectNo === u.projectNo && e.unitCode === u.code)
            const flagged = s.bom.filter((l) => l.projectNo === u.projectNo && l.unitCode === u.code && l.eco).length
            if (!ecr.length && !eco.length && !u.version) return null
            return (
              <tr key={u.projectNo + u.code} className="click" onClick={() => eco[0] && go('eco', eco[0].no)}>
                <td>{u.projectNo}</td><td>{u.code} {u.name}</td><td className="r">{ecr.length}</td><td className="r">{ecr.filter((e) => e.status === '접수' || e.status === '검토중').length || ''}</td>
                <td className="r">{eco.length}</td><td className="r">{eco.filter((e) => e.status === '결재중').length || ''}</td><td className="r">V{u.version}</td><td className="r">{flagged || ''}</td>
              </tr>
            )
          })}</tbody>
        </table>
      </div></div>
    </div>
  )
}
