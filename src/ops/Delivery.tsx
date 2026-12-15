import { CaseViews } from './views'
import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, dateAdd, dateDiff, fmt } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Field, Modal, PageHead } from '../plm/ui'
import { ENGINEERS, INSTALL_STEPS, type AsTicket } from './model'
import { useOps } from './store'
import { AttachCell, AttachCount, AttachPanel } from '../attach/ui'
import { useAttach } from '../attach/store'
import { Empty, GridBar, Kpi, ProjectSelect, Progress, num, useChecks, SplitToggle } from './ui'

/** 출하 관리: FAT 합격 호기만 출하 지시 → 출하 완료 시 설치 건 자동 생성 */
export function ShipScreen() {
  const { s, focus, go, toast } = usePlm()
  const { o, createShipment, ship } = useOps()
  const [show, setShow] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [freight, setFreight] = useState(2400000)
  const [pj, setPj] = useState(focus.ship ?? '1235')
  useEffect(() => { if (focus.ship) setPj(focus.ship) }, [focus.ship])
  const p = s.projects.find((x) => x.no === pj)!
  const machines = Array.from({ length: p.qty }, (_, i) => i + 1)
  const fatOk = (m: number) => o.fats.some((f) => f.projectNo === pj && f.machine === m && f.status === '합격')
  const hasShip = (m: number) => o.shipments.some((x) => x.projectNo === pj && x.machine === m)
  const avail = machines.filter((m) => fatOk(m) && !hasShip(m))
  const [f, setF] = useState({ machine: 0, planDate: dateAdd(TODAY, 3), carrier: '한진정밀물류', vehicle: '11톤 무진동' })
  const sh = o.shipments.find((x) => x.no === done)
  const chk = useChecks(o.shipments.map((x) => x.no))
  return (
    <div className="screen">
      <PageHead crumb="출하·설치" title="출하 관리" desc="FAT에 합격한 호기만 출하 지시를 낼 수 있습니다. 출하 완료를 누르면 운송비가 프로젝트 경비로 잡히고, 현장 설치·시운전 건이 자동으로 만들어집니다.">
        <button className="btn primary" onClick={() => { setF({ ...f, machine: avail[0] ?? 0 }); setShow(true) }}><Icon name="plus" />출하 지시</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields"><Field label="프로젝트"><ProjectSelect value={pj} onChange={setPj} /></Field></div>
        <div className="machines">{machines.map((m) => {
          const shp = o.shipments.find((x) => x.projectNo === pj && x.machine === m)
          return <div key={m} className="mc"><b>{m}호기</b><span>FAT {fatOk(m) ? <Badge v="합격" /> : <Badge v="미완료" t="gray" />}</span><span>출하 {shp ? <Badge v={shp.status} /> : <Badge v="미지시" t="gray" />}</span></div>
        })}</div></div>
      <CaseViews name="ship" statuses={['출하지시', '운송', '설치', '인수']} items={o.shipments.map((x) => {
        const ins = o.installs.find((y) => y.projectNo === x.projectNo && y.machine === x.machine)
        const n = ins ? INSTALL_STEPS.filter((st) => ins.steps[st]).length : 0
        const stage = x.status === '출하대기' ? '출하지시' : !ins || (n === 0 && ins.status !== '인수완료') ? '운송' : ins.status === '인수완료' ? '인수' : '설치'
        const pr = s.projects.find((y) => y.no === x.projectNo)
        return { id: x.no, title: `${x.projectNo} ${pr?.name ?? ''} ${x.machine}호기`, sub: `${x.site} · ${x.carrier} ${x.vehicle}`, meta: stage === '설치' ? `설치 ${n}/${INSTALL_STEPS.length}` : stage === '출하지시' ? `예정 ${x.planDate}` : stage === '운송' ? `출하 ${x.shipDate}` : `인수 ${ins?.acceptedBy ?? ''}`, status: stage, progress: stage === '인수' ? 100 : stage === '설치' ? Math.round(n / INSTALL_STEPS.length * 100) : undefined, start: x.planDate, end: ins?.end ?? x.shipDate, owner: ins?.engineer, late: x.status === '출하대기' && x.planDate < TODAY, onOpen: () => (x.status === '출하대기' ? setDone(x.no) : go('install')) }
      })}>
      <GridBar name="출하목록" total={o.shipments.length} picked={chk.picked.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>출하번호</th><th>프로젝트</th><th>고객사</th><th className="c">호기</th><th>출하 예정일</th><th>출하일</th><th>설치 현장</th><th>운송사</th><th>차량</th><th className="c">상태</th><th /></tr></thead>
          <tbody>{o.shipments.map((x) => {
            const pr = s.projects.find((y) => y.no === x.projectNo)
            return (
              <tr key={x.no} className={chk.has(x.no) ? 'checked' : ''}>{chk.cell(x.no)}<td><b>{x.no}</b></td><td>{x.projectNo} {pr?.name}</td><td>{pr?.customer}</td><td className="c">{x.machine}</td><td>{x.planDate}</td><td>{x.shipDate ?? ''}</td><td>{x.site}</td><td>{x.carrier}</td><td>{x.vehicle}</td><td className="c"><Badge v={x.status} /></td>
                <td>{x.status === '출하대기' ? <button className="btn sm primary" onClick={() => setDone(x.no)}>출하 완료</button> : <button className="btn sm" onClick={() => go('install')}>설치 현황</button>}</td></tr>)
          })}</tbody>
          <tfoot><tr><td /><td colSpan={3} className="c">합계</td><td className="c">{o.shipments.length}대</td><td colSpan={6} className="r">출하완료 {o.shipments.filter((x) => x.status === '출하완료').length} · 대기 {o.shipments.filter((x) => x.status === '출하대기').length}</td><td /></tr></tfoot>
        </table>
      </div></div>
      </CaseViews>
      {show && (
        <Modal title={`출하 지시 · ${p.no} ${p.name}`} onClose={() => setShow(false)} foot={<><button className="btn" onClick={() => setShow(false)}>취소</button><button className="btn primary" disabled={!f.machine} onClick={() => { const no = createShipment({ projectNo: pj, ...f }); setShow(false); toast(`${no} 출하 지시를 등록했습니다.`) }}>지시 등록</button></>}>
          {!avail.length ? <div className="banner warn">출하할 수 있는 호기가 없습니다. FAT 합격 후 출하 지시를 낼 수 있습니다. <span className="link" onClick={() => { setShow(false); go('fat', pj) }}>FAT로 이동</span></div> : (
            <div className="form-grid">
              <Field label="호기"><select value={f.machine} onChange={(e) => setF({ ...f, machine: Number(e.target.value) })}>{avail.map((m) => <option key={m} value={m}>{m}호기 (FAT 합격)</option>)}</select></Field>
              <Field label="출하 예정일"><input type="date" value={f.planDate} onChange={(e) => setF({ ...f, planDate: e.target.value })} /></Field>
              <Field label="운송사"><input value={f.carrier} onChange={(e) => setF({ ...f, carrier: e.target.value })} /></Field>
              <Field label="차량"><select value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })}>{['5톤 윙바디', '5톤 윙바디 + 무진동', '11톤 무진동', '25톤 카고 + 크레인'].map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="설치 현장" wide><input readOnly value={o.customers.find((c) => c.name === p.customer)?.site ?? '-'} /></Field>
            </div>)}
        </Modal>
      )}
      {sh && (
        <Modal title={`출하 완료 · ${sh.no}`} onClose={() => setDone(null)} foot={<><button className="btn" onClick={() => setDone(null)}>취소</button><button className="btn primary" onClick={() => { ship(sh.no, freight); setDone(null); toast(`${sh.no} 출하 완료. 설치·시운전에 IN-${sh.projectNo}-${sh.machine} 건이 생겼습니다.`) }}><Icon name="check" />출하 완료</button></>}>
          <div className="form-grid"><Field label="운송비 (프로젝트 경비 반영)"><input value={fmt(freight)} onChange={(e) => setFreight(num(e.target.value))} /></Field><Field label="출하일"><input readOnly value={TODAY} /></Field></div>
        </Modal>
      )}
    </div>
  )
}

/** 설치·시운전: 현장 단계 체크 → 고객 인수 (전 호기 인수 시 프로젝트 완료·잔금 청구) */
export function InstallScreen() {
  const { s, go, toast } = usePlm()
  const { o, toggleInstallStep, accept } = useOps()
  const [cur, setCur] = useState(o.installs.find((i) => i.status === '설치중')?.no ?? o.installs[0]?.no)
  const [by, setBy] = useState('')
  const ins = o.installs.find((x) => x.no === cur)
  const p = s.projects.find((x) => x.no === ins?.projectNo)
  const doneN = ins ? INSTALL_STEPS.filter((st) => ins.steps[st]).length : 0
  const all = doneN === INSTALL_STEPS.length
  const c = o.customers.find((x) => x.name === p?.customer)
  useEffect(() => { setBy(c?.manager ?? '') }, [c])
  return (
    <div className="screen">
      <PageHead crumb="출하·설치" title="설치·시운전" desc="현장 설치 단계를 체크하며 진척을 관리합니다. 모든 단계가 끝나면 고객 인수 확인을 받고, 전 호기가 인수되면 프로젝트가 완료되고 잔금 청구가 열립니다." />
      <CaseViews name="install" listOnOpen statuses={['설치중', '인수완료']} items={o.installs.map((x) => ({ id: x.no, title: `${x.projectNo} ${x.machine}호기 · ${x.site}`, sub: `${x.projectNo} ${s.projects.find((pp) => pp.no === x.projectNo)?.name ?? ''}`, meta: `${INSTALL_STEPS.filter((st) => x.steps[st]).length}/${INSTALL_STEPS.length} 단계`, status: x.status, progress: Math.round(INSTALL_STEPS.filter((st) => x.steps[st]).length / INSTALL_STEPS.length * 100), start: x.start, end: x.end, owner: x.engineer, onOpen: () => setCur(x.no) }))}>
      <div className="split">
        <SplitToggle name="install" label="설치 목록" />
        <div className="list-panel">
          {o.installs.map((x) => {
            const n = INSTALL_STEPS.filter((st) => x.steps[st]).length
            return (
              <div key={x.no} className={`list-item ${x.no === cur ? 'on' : ''}`} onClick={() => setCur(x.no)}>
                <div className="li-top"><b>{x.no}<AttachCount entity="install" refId={x.no} /></b><Badge v={x.status} /></div>
                <div className="li-title">{s.projects.find((y) => y.no === x.projectNo)?.name} {x.machine}호기</div>
                <div className="muted small">{x.site} · {x.engineer}</div>
                <Progress v={Math.round(n / INSTALL_STEPS.length * 100)} w={200} />
              </div>)
          })}
          {!o.installs.length && <Empty>설치 건이 없습니다. 출하 완료 시 자동으로 생깁니다.</Empty>}
        </div>
        {ins && p ? (
          <div className="content-card scroll"><div className="pad">
            <div className="row-end"><h2 className="doc-title">{ins.no} · {p.name} {ins.machine}호기 <Badge v={ins.status} /></h2></div>
            <div className="muted">{p.customer} · {ins.site} · 담당 엔지니어 {ins.engineer} · 착수 {ins.start}{ins.end ? ` · 인수 ${ins.end} (${ins.acceptedBy})` : ` · 경과 ${Math.max(0, dateDiff(ins.start, TODAY))}일`}</div>
            <div className="checklist mt">{INSTALL_STEPS.map((st, i) => (
              <label key={st} className={`ck ${ins.steps[st] ? 'on' : ''}`}>
                <input type="checkbox" disabled={ins.status === '인수완료'} checked={!!ins.steps[st]} onChange={() => toggleInstallStep(ins.no, st)} />
                <span className="n">{i + 1}</span>{st}
              </label>))}</div>
            <div className="mt"><Progress v={Math.round(doneN / INSTALL_STEPS.length * 100)} w={360} /></div>
            {ins.status === '설치중' && (
              <div className="accept mt">
                <Field label="인수 확인자 (고객)"><input value={by} onChange={(e) => setBy(e.target.value)} /></Field>
                <button className="btn primary self-end" disabled={!all || !by} onClick={() => { accept(ins.no, by); toast(`${ins.machine}호기 고객 인수 완료. 전 호기 인수 시 잔금 청구가 열립니다.`) }}><Icon name="check" />고객 인수 확인</button>
                {!all && <span className="hint self-end">설치 단계 {INSTALL_STEPS.length - doneN}개가 남았습니다.</span>}
              </div>)}
            {ins.status === '인수완료' && <div className="banner info mt">인수 완료. 무상 보증 기간: {ins.end} ~ {dateAdd(ins.end!, 365)} <span className="link" onClick={() => go('billing', p.no)}>잔금 청구 보기</span> · <span className="link" onClick={() => go('as')}>A/S 접수</span></div>}
            <AttachPanel entity="install" refId={ins.no} title="시운전 보고서·현장 사진·고객 인수확인서" hint="현장 사진과 시운전 보고서를 첨부하세요. 고객 인수 시 서명한 인수확인서(PDF)를 남겨 두면 잔금 청구 근거가 됩니다." />
          </div></div>
        ) : <div className="content-card"><Empty>설치 건을 선택하세요.</Empty></div>}
      </div>
      </CaseViews>
    </div>
  )
}

/** A/S 관리: 접수 → 엔지니어 배정 → 처리중 → 완료 (유상이면 청구 생성) */
export function AsScreen() {
  const { s, toast, go } = usePlm()
  const { o, addAs, updateAs } = useOps()
  const { rebind, discard } = useAttach()
  const [st, setSt] = useState<AsTicket['status'] | ''>('')
  const [show, setShow] = useState(false)
  const [act, setAct] = useState<AsTicket | null>(null)
  const done = s.projects.filter((p) => o.installs.some((i) => i.projectNo === p.no))
  const [nf, setNf] = useState({ projectNo: done[0]?.no ?? '', machine: 1, symptom: '' })
  const warranty = (projectNo: string, machine: number) => { const i = o.installs.find((x) => x.projectNo === projectNo && x.machine === machine); return !i?.end || dateDiff(i.end, TODAY) <= 365 }
  const rows = o.as.filter((t) => !st || t.status === st)
  const chk = useChecks(rows.map((t) => t.no))
  const nextLabel: Record<string, string> = { 접수: '엔지니어 배정', 배정: '처리 시작', 처리중: '처리 완료' }
  return (
    <div className="screen">
      <PageHead crumb="출하·설치" title="A/S 관리" desc="납품 설비의 고장·문의를 접수해 엔지니어를 배정하고 처리 결과를 남깁니다. 보증 기간(인수 후 1년)이 지나면 유상으로 접수되고, 유상 건은 완료 시 매출 청구가 만들어집니다.">
        <button className="btn primary" onClick={() => setShow(true)}><Icon name="plus" />A/S 접수</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields"><Field label="상태"><select value={st} onChange={(e) => setSt(e.target.value as AsTicket['status'] | '')}><option value="">전체</option>{['접수', '배정', '처리중', '완료'].map((x) => <option key={x}>{x}</option>)}</select></Field></div>
        <div className="stat-row compact">{(['접수', '배정', '처리중', '완료'] as const).map((x) => <Kpi key={x} label={x} value={o.as.filter((t) => t.status === x).length} />)}</div></div>
      <CaseViews name="as" listOnOpen statuses={['접수', '배정', '처리중', '완료']} items={rows.map((t) => ({ id: t.no, title: t.symptom, sub: `${t.projectNo} ${t.machine}호기 · ${t.customer}`, meta: t.paid ? '유상' : '무상', status: t.status, start: t.date, end: t.visitDate, owner: t.engineer }))}>
      <GridBar name="AS목록" total={rows.length} picked={chk.picked.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>A/S 번호</th><th>접수일</th><th>고객사</th><th>설비</th><th>증상·요청</th><th className="c">구분</th><th>엔지니어</th><th>방문일</th><th>조치 내용</th><th className="r">청구액</th><th className="c">첨부</th><th className="c">상태</th><th /></tr></thead>
          <tbody>{rows.map((t) => (
            <tr key={t.no} className={chk.has(t.no) ? 'checked' : ''}>{chk.cell(t.no)}<td><b>{t.no}</b></td><td>{t.date}</td><td>{t.customer}</td><td>{t.projectNo} {t.machine}호기</td><td className="wrap">{t.symptom}</td><td className="c"><Badge v={t.paid ? '유상' : '무상'} t={t.paid ? 'amber' : 'gray'} /></td><td>{t.engineer ?? ''}</td><td>{t.visitDate ?? ''}</td><td className="wrap">{t.action ?? ''}</td><td className="r">{t.cost ? fmt(t.cost) : ''}</td><AttachCell entity="as" refId={t.no} /><td className="c"><Badge v={t.status} /></td>
              <td>{t.status !== '완료' ? <button className="btn sm" onClick={() => setAct({ ...t, engineer: t.engineer ?? ENGINEERS[0], visitDate: t.visitDate ?? dateAdd(TODAY, 2), action: t.action ?? '' })}>{nextLabel[t.status]}</button> : t.paid && t.cost ? <button className="btn sm" onClick={() => go('billing', t.projectNo)}>청구</button> : null}</td></tr>))}</tbody>
          <tfoot><tr><td /><td colSpan={2} className="c">합계</td><td colSpan={7} /><td className="r">{fmt(rows.reduce((a, t) => a + t.cost, 0))}</td><td colSpan={3} className="r">{rows.length}건</td></tr></tfoot>
        </table>
      </div></div>
      </CaseViews>
      {show && (
        <Modal title="A/S 접수" onClose={() => { discard('as', 'new'); setShow(false) }} foot={<><button className="btn" onClick={() => { discard('as', 'new'); setShow(false) }}>취소</button><button className="btn primary" disabled={!nf.symptom || !nf.projectNo} onClick={() => { const p = s.projects.find((x) => x.no === nf.projectNo)!; const no = addAs({ date: TODAY, projectNo: nf.projectNo, customer: p.customer, machine: nf.machine, symptom: nf.symptom, paid: !warranty(nf.projectNo, nf.machine) }); rebind('as', 'new', no); setShow(false); setNf({ ...nf, symptom: '' }); toast(`${no} A/S를 접수했습니다.`) }}>접수</button></>}>
          <div className="form-grid">
            <Field label="납품 설비" wide><select value={nf.projectNo} onChange={(e) => setNf({ ...nf, projectNo: e.target.value, machine: 1 })}>{done.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name} ({p.customer})</option>)}</select></Field>
            <Field label="호기"><select value={nf.machine} onChange={(e) => setNf({ ...nf, machine: Number(e.target.value) })}>{o.installs.filter((i) => i.projectNo === nf.projectNo).map((i) => <option key={i.machine} value={i.machine}>{i.machine}호기</option>)}</select></Field>
            <Field label="보증"><input readOnly value={warranty(nf.projectNo, nf.machine) ? '보증 기간 내 (무상)' : '보증 만료 (유상)'} /></Field>
            <Field label="증상·요청 내용" wide><input value={nf.symptom} onChange={(e) => setNf({ ...nf, symptom: e.target.value })} placeholder="예: 비전 카메라 인식 불량" /></Field>
          </div>
          <AttachPanel entity="as" refId="new" title="고장 부위 사진" hint="고객이 보내 온 고장 사진·영상을 끌어다 놓으면 접수와 함께 저장됩니다." />
        </Modal>
      )}
      {act && (
        <Modal wide title={`${act.no} · ${nextLabel[act.status]}`} onClose={() => setAct(null)} foot={<><button className="btn" onClick={() => setAct(null)}>취소</button><button className="btn primary" disabled={act.status === '처리중' && !act.action} onClick={() => {
          const next = act.status === '접수' ? '배정' : act.status === '배정' ? '처리중' : '완료'
          updateAs(act.no, { engineer: act.engineer, visitDate: act.visitDate, action: act.action, cost: act.cost, paid: act.paid, status: next })
          setAct(null); toast(next === '완료' && act.paid && act.cost ? `${act.no} 완료. 유상 청구 ${fmt(act.cost)}원이 매출·수금에 등록되었습니다.` : `${act.no} → ${next}`)
        }}>{nextLabel[act.status]}</button></>}>
          <div className="opinion"><b>증상</b> {act.symptom}</div>
          <div className="form-grid mt">
            <Field label="엔지니어"><select value={act.engineer} onChange={(e) => setAct({ ...act, engineer: e.target.value })}>{ENGINEERS.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="방문일"><input type="date" value={act.visitDate} onChange={(e) => setAct({ ...act, visitDate: e.target.value })} /></Field>
            <Field label="구분"><select value={act.paid ? '유상' : '무상'} onChange={(e) => setAct({ ...act, paid: e.target.value === '유상' })}><option>무상</option><option>유상</option></select></Field>
            {act.status === '처리중' && <><Field label="조치 내용" wide><input value={act.action} onChange={(e) => setAct({ ...act, action: e.target.value })} /></Field>{act.paid && <Field label="청구 금액"><input value={fmt(act.cost)} onChange={(e) => setAct({ ...act, cost: num(e.target.value) })} /></Field>}</>}
          </div>
          <AttachPanel entity="as" refId={act.no} title="서비스 리포트·고장 부위 사진" />
        </Modal>
      )}
    </div>
  )
}
