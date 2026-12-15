import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, dateAdd, dateDiff } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Modal, PageHead } from '../plm/ui'
import { STAGES, won, type Milestone } from './model'
import { phaseProgress, projectCost, useOps } from './store'
import { Kpi, Progress, SplitToggle } from './ui'

const LINKS: Record<string, [string, string]> = { 설계: ['bom', 'BOM'], 구매: ['postatus', '발주 현황'], 제작: ['wo', '작업지시'], FAT: ['fat', 'FAT'], 출하: ['ship', '출하'], '설치·시운전': ['install', '설치'] }

/** 프로젝트 일정·진척: 계획 일정(간트) + 실제 데이터에서 계산한 단계별 진척 */
export function ScheduleScreen() {
  const { s, focus, go, toast } = usePlm()
  const { o, setSchedule } = useOps()
  const [pj, setPj] = useState(focus.schedule ?? '1251')
  const [edit, setEdit] = useState<Milestone[] | null>(null)
  const [view, setViewRaw] = useState<'간트' | '상세'>(() => { try { return localStorage.getItem('sched-view') === '상세' ? '상세' : '간트' } catch { return '간트' } })
  const setView = (v: '간트' | '상세') => { setViewRaw(v); try { localStorage.setItem('sched-view', v) } catch { /* 무시 */ } }
  useEffect(() => { if (focus.schedule) { setPj(focus.schedule); setViewRaw('상세') } }, [focus.schedule])
  const p = s.projects.find((x) => x.no === pj) ?? s.projects[0]
  const ms = o.schedules[p.no] ?? []
  const prog = phaseProgress(p.no, o, s)
  const cost = projectCost(p.no, o, s.orders)
  const start = ms.length ? ms[0].start : p.orderDate
  const end = ms.length ? ms[ms.length - 1].end : p.due
  const span = Math.max(1, dateDiff(start, end))
  const x = (d: string) => Math.max(0, Math.min(100, dateDiff(start, d) / span * 100))
  const overall = Math.round(Object.values(prog).reduce((a, v) => a + v, 0) / 6)
  const dday = dateDiff(TODAY, p.due)
  const late = (m: Milestone) => m.end < TODAY && (prog[m.name] ?? 0) < 100
  const months: string[] = []
  for (let d = start.slice(0, 7) + '-01'; d <= end; d = dateAdd(d, 32).slice(0, 7) + '-01') months.push(d)
  return (
    <div className="screen">
      <PageHead crumb="프로젝트" title="프로젝트 일정·진척" desc="수주 시 만들어진 기본 일정(설계→구매→제작→FAT→출하→설치)과 실제 진척입니다. 진척률은 BOM 배포·입고·작업 실적·FAT·출하·설치 데이터에서 자동으로 계산됩니다.">
        {view === '상세' && <button className="btn" onClick={() => setEdit(ms.map((m) => ({ ...m })))}><Icon name="edit" />일정 수정</button>}
      </PageHead>
      <div className="view-switch" role="tablist" aria-label="보기 전환">
        {(['간트', '상세'] as const).map((v) => <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v === '간트' ? '전체 간트' : '프로젝트 상세'}</button>)}
        <span className="vs-count">{s.projects.length}개 프로젝트</span>
      </div>
      {view === '간트' && <PortfolioGantt onOpen={(no) => { setPj(no); setView('상세') }} />}
      {view === '상세' && <div className="split">
        <SplitToggle name="project" label="프로젝트 목록" />
        <div className="list-panel">
          {s.projects.map((x) => {
            const pr = phaseProgress(x.no, o, s)
            const ov = Math.round(Object.values(pr).reduce((a, v) => a + v, 0) / 6)
            return (
              <div key={x.no} className={`list-item ${x.no === p.no ? 'on' : ''}`} onClick={() => setPj(x.no)}>
                <div className="li-top"><b>{x.no}</b><Badge v={x.status} /></div>
                <div className="li-title">{x.name}</div>
                <div className="muted small">{x.customer} · 납기 {x.due}</div>
                <Progress v={ov} w={200} />
              </div>
            )
          })}
        </div>
        <div className="content-card scroll">
          <div className="pad">
            <div className="row-end"><h2 className="doc-title">{p.no} {p.name} <Badge v={p.status} /></h2><span className="muted">{p.customer} · {p.equipment} · {p.qty}대 · PM {p.pm}</span></div>
            <div className="pipeline mt">{STAGES.map((st, i) => <div key={st} className={`pl ${i < STAGES.indexOf(p.status) ? 'done' : i === STAGES.indexOf(p.status) ? 'on' : ''}`}>{st}</div>)}</div>
            <div className="stat-row mt">
              <Kpi label="전체 진척" value={`${overall}%`} />
              <Kpi label="납기" value={p.due} sub={p.status === '완료' ? '완료' : dday >= 0 ? `D-${dday}` : `D+${-dday} 경과`} tone={p.status !== '완료' && dday < 14 ? 'bad' : undefined} />
              <Kpi label="수주 금액" value={`${won(cost.revenue / 1e6)}백만`} onClick={() => go('salesorder')} />
              <Kpi label="원가 실적 / 예산" value={`${won(cost.total / 1e6)} / ${won(cost.budgetTotal / 1e6)}백만`} tone={cost.total > cost.budgetTotal ? 'bad' : undefined} onClick={() => go('cost', p.no)} />
              <Kpi label="지연 단계" value={ms.filter(late).length} tone={ms.some(late) ? 'bad' : 'good'} />
            </div>
            <div className="section-title">일정 (계획 막대 · 진척 채움 · 빨간 선 = 오늘)</div>
            <div className="gantt">
              <div className="g-row g-head"><div className="g-name">단계</div><div className="g-track">{months.filter((m) => m >= start).map((m) => <span key={m} style={{ left: `${x(m)}%` }}>{m.slice(2, 7).replace('-', '.')}</span>)}</div><div className="g-pct">진척</div></div>
              {ms.map((m) => (
                <div key={m.name} className="g-row">
                  <div className="g-name"><span className="link" onClick={() => go(LINKS[m.name][0], p.no)}>{m.name}</span>{late(m) && <Badge v="지연" />}</div>
                  <div className="g-track">
                    <div className={`g-bar ${late(m) ? 'late' : ''}`} style={{ left: `${x(m.start)}%`, width: `${Math.max(1.5, x(m.end) - x(m.start))}%` }} title={`${m.start} ~ ${m.end}`}>
                      <i style={{ width: `${prog[m.name] ?? 0}%` }} /><em>{m.start.slice(5)}~{m.end.slice(5)}</em>
                    </div>
                    {TODAY >= start && TODAY <= end && <div className="g-today" style={{ left: `${x(TODAY)}%` }} />}
                  </div>
                  <div className="g-pct"><Progress v={prog[m.name] ?? 0} w={110} /></div>
                </div>
              ))}
            </div>
            <div className="section-title">바로 가기</div>
            <div className="quick">
              {[['projunit', '프로젝트·Unit 구성'], ['bom', '설계 BOM'], ['pocreate', '발주 생성'], ['receive', '입고 처리'], ['wo', '작업지시'], ['fat', 'FAT 검사'], ['ship', '출하 관리'], ['install', '설치·시운전'], ['billing', '매출·수금'], ['cost', '원가']].map(([id, l]) => (
                <button key={id} className="btn" onClick={() => go(id, id === 'bom' ? `${p.no}-01` : p.no)}>{l}</button>
              ))}
            </div>
          </div>
        </div>
      </div>}
      {edit && (
        <Modal title={`${p.no} 일정 수정`} onClose={() => setEdit(null)} foot={<><button className="btn" onClick={() => setEdit(null)}>취소</button><button className="btn primary" onClick={() => { setSchedule(p.no, edit); setEdit(null); toast('일정을 저장했습니다.') }}><Icon name="save" />저장</button></>}>
          <table className="tbl"><thead><tr><th>단계</th><th>시작</th><th>종료</th><th className="r">기간</th></tr></thead>
            <tbody>{edit.map((m, i) => (
              <tr key={m.name}><td>{m.name}</td>
                <td><input type="date" className="cell-in" value={m.start} onChange={(e) => setEdit(edit.map((y, k) => (k === i ? { ...y, start: e.target.value } : y)))} /></td>
                <td><input type="date" className="cell-in" value={m.end} onChange={(e) => setEdit(edit.map((y, k) => (k === i ? { ...y, end: e.target.value } : y)))} /></td>
                <td className="r">{dateDiff(m.start, m.end)}일</td></tr>))}</tbody>
          </table>
        </Modal>
      )}
    </div>
  )
}

/** 3안 전체 간트: 모든 프로젝트의 단계 막대를 한 타임라인에 (막대 채움 = 실제 진척) */
function PortfolioGantt({ onOpen }: { onOpen: (no: string) => void }) {
  const { s } = usePlm()
  const { o } = useOps()
  const rows = s.projects.map((p) => ({ p, ms: o.schedules[p.no] ?? [], prog: phaseProgress(p.no, o, s) }))
  const all = rows.flatMap((r) => r.ms.length ? [r.ms[0].start, r.ms[r.ms.length - 1].end] : [r.p.orderDate, r.p.due])
  const start = all.reduce((a, d) => (d < a ? d : a), all[0] ?? TODAY).slice(0, 7) + '-01'
  const end = all.reduce((a, d) => (d > a ? d : a), all[0] ?? TODAY)
  const span = Math.max(1, dateDiff(start, end))
  const x = (d: string) => Math.max(0, Math.min(100, dateDiff(start, d) / span * 100))
  const months: string[] = []
  for (let d = start; d <= end; d = dateAdd(d, 32).slice(0, 7) + '-01') months.push(d)
  const COLORS: Record<string, string> = { 설계: '#7A8BA8', 구매: '#B58B3C', 제작: '#A3461F', FAT: '#5C7F5A', 출하: '#6C5B8C', '설치·시운전': '#3F7F86' }
  return (
    <div className="content-card scroll"><div className="pad">
      <div className="pg-legend">{Object.entries(COLORS).map(([k, c]) => <span key={k}><i style={{ background: c }} />{k}</span>)}<span><i className="today" />오늘 {TODAY}</span><span className="muted">막대 진하게 채운 부분 = 실제 진척 · 행을 누르면 프로젝트 상세</span></div>
      <div className="gantt pgantt">
        <div className="g-row g-head"><div className="g-name">프로젝트</div><div className="g-track">{months.map((m) => <span key={m} style={{ left: `${x(m)}%` }}>{m.slice(2, 7).replace('-', '.')}</span>)}</div><div className="g-pct">전체 진척</div></div>
        {rows.map(({ p, ms, prog }) => {
          const ov = Math.round(Object.values(prog).reduce((a, v) => a + v, 0) / 6)
          const dd = dateDiff(TODAY, p.due)
          return (
            <div key={p.no} className="g-row click" onClick={() => onOpen(p.no)} title={`${p.no} ${p.name} 상세 보기`}>
              <div className="g-name"><div><b>{p.no}</b> {p.name}</div><div className="muted small">{p.customer} · 납기 {p.due}{p.status !== '완료' && <span className={dd < 14 ? 'err-text' : ''}> {dd >= 0 ? `D-${dd}` : `D+${-dd}`}</span>}</div></div>
              <div className="g-track">
                {ms.map((m) => {
                  const late = m.end < TODAY && (prog[m.name] ?? 0) < 100
                  return <div key={m.name} className={`g-bar pg ${late ? 'late' : ''}`} style={{ left: `${x(m.start)}%`, width: `${Math.max(0.8, x(m.end) - x(m.start))}%`, background: `${COLORS[m.name]}40`, borderColor: COLORS[m.name] }} title={`${m.name} ${m.start} ~ ${m.end} · 진척 ${prog[m.name] ?? 0}%${late ? ' · 지연' : ''}`}><i style={{ width: `${prog[m.name] ?? 0}%`, background: COLORS[m.name] }} /></div>
                })}
                <div className="g-due" style={{ left: `${x(p.due)}%` }} title={`납기 ${p.due}`} />
                {TODAY >= start && TODAY <= end && <div className="g-today" style={{ left: `${x(TODAY)}%` }} />}
              </div>
              <div className="g-pct"><Progress v={ov} w={110} /></div>
            </div>
          )
        })}
      </div>
    </div></div>
  )
}
