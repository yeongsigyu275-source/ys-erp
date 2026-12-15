import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, dateAdd, dateDiff } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Field, Modal, PageHead } from '../plm/ui'
import { LABOR_RATE, TEAMS, WORKERS, WO_STEPS, won, type WoStatus } from './model'
import { pickList } from './Material'
import { useOps, woProgress } from './store'
import { Empty, GridBar, Jump, Kpi, ProjectSelect, Progress, useChecks } from './ui'

/** 작업지시: 배포된 Unit 단위로 조립 작업지시 생성 */
export function WoScreen() {
  const { s, go, toast } = usePlm()
  const { o, createWo } = useOps()
  const [pj, setPj] = useState('')
  const [show, setShow] = useState(false)
  const rows = o.wos.filter((w) => !pj || w.projectNo === pj)
  const chk = useChecks(rows.map((w) => w.no))
  const hoursOf = (no: string) => o.logs.filter((l) => l.woNo === no).reduce((a, l) => a + l.hours, 0)
  return (
    <div className="screen">
      <PageHead crumb="생산" title="작업지시" desc="설계가 배포한 Unit 단위로 조립 작업지시를 냅니다. 작업지시가 나가면 BOM 소요량이 자재 불출 대상(할당)이 되고, 작업 실적이 쌓이면 진척률과 노무비가 계산됩니다.">
        <button className="btn primary" onClick={() => setShow(true)}><Icon name="plus" />작업지시 생성</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields"><Field label="프로젝트"><ProjectSelect all value={pj} onChange={setPj} /></Field></div>
        <div className="stat-row compact">{(['대기', '자재불출', '작업중', '완료'] as WoStatus[]).map((st) => <Kpi key={st} label={st} value={rows.filter((w) => w.status === st).length} />)}</div></div>
      <GridBar name="작업지시" total={rows.length} picked={chk.picked.length}>
        <button className="btn" disabled={chk.picked.length !== 1} onClick={() => go('issue', chk.picked[0])}>선택 불출</button>
        <button className="btn" disabled={chk.picked.length !== 1} onClick={() => go('worklog', chk.picked[0])}>선택 실적 등록</button>
      </GridBar>
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>작업지시</th><th>지시일</th><th>프로젝트</th><th>Unit</th><th>작업팀</th><th>착수</th><th>완료 예정</th><th className="c">자재 불출</th><th>진척</th><th className="r">투입 공수</th><th className="c">상태</th><th /></tr></thead>
          <tbody>{rows.map((w) => {
            const pl = pickList(w, s)
            const need = pl.reduce((a, l) => a + l.need, 0)
            const iss = pl.reduce((a, l) => a + l.issued, 0)
            const hrs = o.logs.filter((l) => l.woNo === w.no).reduce((a, l) => a + l.hours, 0)
            const late = w.status !== '완료' && w.due < TODAY
            return (
              <tr key={w.no} className={chk.has(w.no) ? 'checked' : ''}>
                {chk.cell(w.no)}<td><Jump to="worklog" param={w.no}>{w.no}</Jump></td><td>{w.date}</td><td>{w.projectNo}</td><td>{w.unitCode} {w.unitName}</td><td>{w.team}</td><td>{w.start}</td><td>{w.due} {late && <Badge v="지연" />}</td>
                <td className="c">{Math.round(iss / Math.max(1, need) * 100)}%</td><td><Progress v={woProgress(w)} /></td><td className="r">{hrs}h</td><td className="c"><Badge v={w.status} /></td>
                <td className="nowrap">{w.status !== '완료' && <><button className="btn sm" onClick={() => go('issue', w.no)}>불출</button> <button className="btn sm" onClick={() => go('worklog', w.no)}>실적</button></>}</td>
              </tr>)
          })}</tbody>
          <tfoot><tr><td /><td colSpan={2} className="c">합계</td><td colSpan={7} /><td className="r">{rows.reduce((a, w) => a + hoursOf(w.no), 0)}h</td><td colSpan={2} className="r">{rows.length}건</td></tr></tfoot>
        </table>
        {!rows.length && <Empty>작업지시가 없습니다.</Empty>}
      </div></div>
      {show && <WoCreate onClose={() => setShow(false)} onDone={(no) => { setShow(false); toast(`${no} 작업지시를 생성했습니다. 자재 불출 대상이 되었습니다.`) }} create={createWo} />}
    </div>
  )
}

function WoCreate({ onClose, onDone, create }: { onClose: () => void; onDone: (no: string) => void; create: ReturnType<typeof useOps>['createWo'] }) {
  const { s } = usePlm()
  const { o } = useOps()
  const cands = s.projects.filter((p) => s.units.some((u) => u.projectNo === p.no))
  const [pj, setPj] = useState(cands.find((p) => p.no === '1251')?.no ?? cands[0]?.no ?? '')
  const units = s.units.filter((u) => u.projectNo === pj)
  const free = units.filter((u) => !o.wos.some((w) => w.projectNo === pj && w.unitCode === u.code))
  const [unit, setUnit] = useState('')
  const [f, setF] = useState({ team: TEAMS[0], start: dateAdd(TODAY, 2), due: dateAdd(TODAY, 12) })
  const u = units.find((x) => x.code === (unit || free[0]?.code))
  const released = u && (u.state === '배포' || u.state === '개정중')
  return (
    <Modal title="작업지시 생성" onClose={onClose} foot={<><button className="btn" onClick={onClose}>취소</button><button className="btn primary" disabled={!u || !released} onClick={() => u && onDone(create(pj, u.code, f.team, f.start, f.due))}>생성</button></>}>
      <div className="form-grid">
        <Field label="프로젝트" wide><select value={pj} onChange={(e) => { setPj(e.target.value); setUnit('') }}>{cands.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name}</option>)}</select></Field>
        <Field label="Unit" wide><select value={u?.code ?? ''} onChange={(e) => setUnit(e.target.value)}>{free.map((x) => <option key={x.code} value={x.code}>{x.code} {x.name} (BOM {x.state})</option>)}</select></Field>
        <Field label="작업팀"><select value={f.team} onChange={(e) => setF({ ...f, team: e.target.value })}>{TEAMS.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="착수일"><input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
        <Field label="완료 예정일"><input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
      </div>
      {!free.length && <div className="banner info mt">이 프로젝트의 모든 Unit에 작업지시가 나가 있습니다.</div>}
      {u && !released && <div className="banner warn mt">이 Unit의 BOM이 아직 배포되지 않았습니다({u.state}). 설계 BOM을 배포한 뒤 작업지시를 낼 수 있습니다.</div>}
    </Modal>
  )
}

/** 작업 실적: 조회 화면 + [실적 등록] 등록 창 */
export function WorkLogScreen() {
  const { focus, s } = usePlm()
  const { o } = useOps()
  const [pj, setPj] = useState('')
  const [filter, setFilter] = useState('')
  const [worker, setWorker] = useState('')
  const [step, setStep] = useState('')
  const [reg, setReg] = useState<string | null>(null)
  useEffect(() => { if (focus.worklog) { setPj(''); setFilter(focus.worklog); setReg(focus.worklog) } }, [focus.worklog])
  const woOf = (no: string) => o.wos.find((w) => w.no === no)
  const wos = o.wos.filter((w) => !pj || w.projectNo === pj)
  const logs = o.logs.filter((l) => (!pj || woOf(l.woNo)?.projectNo === pj) && (!filter || l.woNo === filter) && (!worker || l.worker === worker) && (!step || l.step === step))
  const hoursOf = (woNos: string[]) => o.logs.filter((l) => woNos.includes(l.woNo) && (!worker || l.worker === worker) && (!step || l.step === step)).reduce((a, l) => a + l.hours, 0)
  const woProg = (w: { steps: Record<string, number> }) => Math.round(WO_STEPS.reduce((a, st) => a + (w.steps[st] ?? 0), 0) / WO_STEPS.length)
  const pjRows = s.projects.map((p) => { const ws = o.wos.filter((w) => w.projectNo === p.no); return { p, ws, hours: hoursOf(ws.map((w) => w.no)), prog: ws.length ? Math.round(ws.reduce((a, w) => a + woProg(w), 0) / ws.length) : 0 } }).filter((r) => r.ws.length)
  const open = o.wos.filter((w) => w.status !== '완료')
  return (
    <div className="screen">
      <PageHead crumb="생산" title="작업 실적" desc="작업자별 투입 시간과 공정 진척 내역입니다. 새 실적은 [실적 등록]으로 입력합니다. 네 공정이 모두 100%가 되면 작업지시가 완료되고, 투입 공수는 프로젝트 노무비로 집계됩니다.">
        <button className="btn primary" disabled={!open.length} onClick={() => setReg(filter && open.some((w) => w.no === filter) ? filter : open[0]?.no ?? null)}><Icon name="plus" />실적 등록</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields">
        <Field label="프로젝트"><ProjectSelect all value={pj} onChange={(v) => { setPj(v); if (filter && woOf(filter)?.projectNo !== v && v) setFilter('') }} /></Field>
        <Field label="작업지시"><select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">전체</option>{wos.map((w) => <option key={w.no} value={w.no}>{w.no} {w.unitName}</option>)}</select></Field>
        <Field label="작업자"><select value={worker} onChange={(e) => setWorker(e.target.value)}><option value="">전체</option>{WORKERS.map((w) => <option key={w}>{w}</option>)}</select></Field>
        <Field label="공정"><select value={step} onChange={(e) => setStep(e.target.value)}><option value="">전체</option>{WO_STEPS.map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div><div className="stat-row compact"><Kpi label="건수" value={logs.length} /><Kpi label="투입 시간" value={`${logs.reduce((a, l) => a + l.hours, 0)}h`} /><Kpi label="노무비" value={`${won(logs.reduce((a, l) => a + l.hours, 0) * LABOR_RATE)}원`} /></div></div>
      <div className="po-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0 }}>
        <GridBar name="작업실적" total={logs.length} />
        <div className="content-card" style={{ minHeight: 0 }}>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>일자</th><th>프로젝트</th><th>작업지시</th><th>작업자</th><th>공정</th><th className="r">시간</th><th className="r">노무비</th><th>메모</th></tr></thead>
            <tbody>{logs.map((l) => <tr key={l.id}><td>{l.date}</td><td>{woOf(l.woNo)?.projectNo}</td><td>{l.woNo}</td><td>{l.worker}</td><td>{l.step}</td><td className="r">{l.hours}</td><td className="r">{won(l.hours * LABOR_RATE)}</td><td>{l.note}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan={5} className="c">합계</td><td className="r">{logs.reduce((a, l) => a + l.hours, 0)}</td><td className="r">{won(logs.reduce((a, l) => a + l.hours, 0) * LABOR_RATE)}</td><td /></tr></tfoot>
          </table>{!logs.length && <Empty>실적이 없습니다.</Empty>}</div>
        </div>
        </div>
        <div className="content-card scroll wl-side" style={{ minHeight: 0 }}><div className="pad">
          {!pj && !filter && <>
            <div className="section-title" style={{ marginTop: 0 }}>프로젝트별 노무비·진척</div>
            <table className="tbl nono"><thead><tr><th>프로젝트</th><th className="r">투입</th><th className="r">노무비</th><th>진척</th></tr></thead>
              <tbody>{pjRows.map((r) => <tr key={r.p.no} className="click" onClick={() => setPj(r.p.no)}><td><a className="link">{r.p.no}</a> {r.p.name}<div className="muted small">작업지시 {r.ws.length}건</div></td><td className="r">{r.hours}h</td><td className="r">{won(r.hours * LABOR_RATE)}</td><td><Progress v={r.prog} w={70} /></td></tr>)}</tbody>
              <tfoot><tr><td className="c">합계</td><td className="r">{pjRows.reduce((a, r) => a + r.hours, 0)}h</td><td className="r">{won(pjRows.reduce((a, r) => a + r.hours, 0) * LABOR_RATE)}</td><td /></tr></tfoot>
            </table>
          </>}
          {pj && (() => { const r = pjRows.find((x) => x.p.no === pj); return (
            <div className="pj-sum">
              <div className="row-end"><b>{pj} {s.projects.find((p) => p.no === pj)?.name}</b><a className="link small" onClick={() => { setPj(''); setFilter('') }}>전체 보기</a></div>
              <div className="pj-sum-kpi"><div><span>작업지시</span><b>{r?.ws.length ?? 0}건</b></div><div><span>투입 공수</span><b>{r?.hours ?? 0}h</b></div><div><span>노무비 합계</span><b>{won((r?.hours ?? 0) * LABOR_RATE)}원</b></div></div>
              <div className="pj-sum-prog"><span>전체 공정 진척</span><Progress v={r?.prog ?? 0} w={200} /></div>
            </div>) })()}
          {(pj || filter) && <div className="section-title">작업지시별 공정 진척</div>}
          {(pj || filter) && wos.filter((w) => !filter || w.no === filter).map((w) => (
            <div key={w.no} className="mt">
              <div className="row-end"><b>{w.no} {w.unitName}</b><span className="wo-cost"><span className="muted small">{hoursOf([w.no])}h · {won(hoursOf([w.no]) * LABOR_RATE)}원</span><Badge v={w.status} /></span></div>
              <table className="tbl"><tbody>{WO_STEPS.map((s) => <tr key={s}><td>{s}</td><td><Progress v={w.steps[s] ?? 0} w={160} /></td></tr>)}</tbody></table>
            </div>
          ))}
        </div></div>
      </div>
      {reg && <WorkLogModal woNo={reg} onClose={() => setReg(null)} />}
    </div>
  )
}

function WorkLogModal({ woNo, onClose }: { woNo: string; onClose: () => void }) {
  const { toast } = usePlm()
  const { o, addLog } = useOps()
  const open = o.wos.filter((w) => w.status !== '완료')
  const [f, setF] = useState({ woNo, date: TODAY, worker: WORKERS[0], step: WO_STEPS[0] as string, hours: 8, note: '' })
  const wo = o.wos.find((w) => w.no === f.woNo)
  const cur = wo?.steps[f.step] ?? 0
  const [progress, setProgress] = useState(Math.min(100, cur + 20))
  const pickStep = (step: string) => { setF({ ...f, step }); setProgress(Math.min(100, (wo?.steps[step] ?? 0) + 20)) }
  const submit = () => {
    if (!wo) return
    addLog({ woNo: f.woNo, date: f.date, worker: f.worker, step: f.step, hours: f.hours, note: f.note }, progress)
    const done = WO_STEPS.every((s) => (s === f.step ? progress : wo.steps[s]) >= 100)
    toast(done ? `${wo.no} 모든 공정이 100%가 되어 작업 완료 처리했습니다.` : `실적 ${f.hours}h 등록 · ${f.step} ${progress}%`)
    onClose()
  }
  return (
    <Modal title="작업 실적 등록" onClose={onClose} foot={<><button className="btn" onClick={onClose}>취소</button><button className="btn primary" disabled={!wo || !f.hours} onClick={submit}><Icon name="save" />등록</button></>}>
      <div className="form-grid">
        <Field label="작업지시" wide><select value={f.woNo} onChange={(e) => setF({ ...f, woNo: e.target.value })}>{open.map((w) => <option key={w.no} value={w.no}>{w.no} {w.unitName} ({w.status})</option>)}</select></Field>
        <Field label="작업일"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="작업자"><select value={f.worker} onChange={(e) => setF({ ...f, worker: e.target.value })}>{WORKERS.map((w) => <option key={w}>{w}</option>)}</select></Field>
        <Field label="공정"><select value={f.step} onChange={(e) => pickStep(e.target.value)}>{WO_STEPS.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="투입 시간(h)"><input type="number" min={0.5} step={0.5} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })} /></Field>
        <Field label={`공정 진척 (현재 ${cur}% → ${progress}%)`} wide><input type="range" min={0} max={100} step={10} value={progress} onChange={(e) => setProgress(Number(e.target.value))} /></Field>
        <Field label="메모" wide><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

/** 생산 현황판 (칸반) */
export function ProdBoard() {
  const { s, go } = usePlm()
  const { o } = useOps()
  const cols: WoStatus[] = ['대기', '자재불출', '작업중', '완료']
  const week = o.logs.filter((l) => dateDiff(l.date, TODAY) < 7)
  const byWorker = WORKERS.map((w) => ({ w, h: week.filter((l) => l.worker === w).reduce((a, l) => a + l.hours, 0) }))
  return (
    <div className="screen">
      <PageHead crumb="생산" title="생산 현황판" desc="작업지시를 상태별로 봅니다. 카드를 누르면 다음 할 일(불출·실적)로 이동합니다. 아래는 최근 7일 작업자별 투입 시간입니다." />
      <div className="kanban">
        {cols.map((c) => (
          <div key={c} className="kb-col">
            <div className="kb-head"><Badge v={c} /> <b>{o.wos.filter((w) => w.status === c).length}</b></div>
            {o.wos.filter((w) => w.status === c).map((w) => {
              const p = s.projects.find((x) => x.no === w.projectNo)
              const d = dateDiff(TODAY, w.due)
              return (
                <div key={w.no} className="kb-card" onClick={() => go(c === '대기' ? 'issue' : c === '완료' ? 'wo' : 'worklog', w.no)}>
                  <div className="li-top"><b>{w.no}</b>{c !== '완료' && <span className={`muted small ${d < 0 ? 'err-text' : ''}`}>{d >= 0 ? `D-${d}` : `D+${-d}`}</span>}</div>
                  <div>{w.unitName}</div>
                  <div className="muted small">{p?.name} · {w.team}</div>
                  <Progress v={woProgress(w)} w={200} />
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <div className="content-card" style={{ minHeight: 0, flex: 'none' }}><div className="pad">
        <div className="section-title" style={{ marginTop: 0 }}>최근 7일 작업자별 투입 시간 (주 40h 기준)</div>
        <div className="loadbars">{byWorker.map(({ w, h }) => <div key={w} className="lb"><span>{w}</span><div className="pct-bar"><i style={{ width: `${Math.min(100, h / 40 * 100)}%`, background: h > 40 ? '#d64545' : undefined }} /></div><b>{h}h</b></div>)}</div>
        <div className="muted small mt">작업지시 번호를 누르면 이동: {o.wos.map((w) => <Jump key={w.no} to="worklog" param={w.no}>{w.no} </Jump>)}</div>
      </div></div>
    </div>
  )
}
